package com.dyseh.wordgarden;

import android.app.Activity;
import android.content.ClipData;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.*;
import java.nio.charset.StandardCharsets;

public final class GardenActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/index.html";
    private static final int OPEN = 1, SAVE = 2;
    private WebView web;
    private GardenSpeech speech;
    private GardenReader reader;
    private ValueCallback<Uri[]> pendingFile;
    private String pendingBackup;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        FrameLayout root = new FrameLayout(this);
        root.addView(web);
        if (Build.VERSION.SDK_INT >= 35) {
            // Android 15 draws under system bars. Resize the viewport for the keyboard too.
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets edges = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new LocalGame());
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                       FileChooserParams params) {
                if (pendingFile != null) pendingFile.onReceiveValue(null);
                pendingFile = callback;
                boolean photo = String.join(",", params.getAcceptTypes()).contains("image/");
                Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType(photo ? "image/*" : "*/*");
                picker.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,
                    photo && params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                if (photo) picker.putExtra(Intent.EXTRA_MIME_TYPES,
                    new String[]{"image/jpeg", "image/png", "image/webp"});
                try {
                    startActivityForResult(picker, OPEN);
                } catch (ActivityNotFoundException e) {
                    callback.onReceiveValue(null);
                    pendingFile = null;
                    message("No file picker is available on this device.");
                }
                return true;
            }
        });
        speech = new GardenSpeech(this, web);
        reader = new GardenReader(web);
        web.addJavascriptInterface(reader, "GardenReader");
        web.addJavascriptInterface(speech, "GardenSpeech");
        web.addJavascriptInterface(new BackupWriter(), "GardenFiles");
        web.loadUrl(START);
    }

    // Serve the packaged Vite bundle under one stable, secure origin for IndexedDB,
    // nested workers, WASM and the optional voice cache. Never load a remote document.
    private final class LocalGame extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (request.isForMainFrame() && request.hasGesture()
                && "https".equals(uri.getScheme()) && !HOST.equals(uri.getHost())) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (ActivityNotFoundException e) {
                    message("No browser available.");
                }
            }
            return true;
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (HOST.equals(uri.getHost()) && "https".equals(uri.getScheme())) {
                String path = uri.getPath();
                if (path != null && path.matches("/[A-Za-z0-9_./-]+") && !path.contains("..")) {
                    try {
                        InputStream data = getAssets().open(path.substring(1));
                        WebResourceResponse response = new WebResourceResponse(mime(path), null, data);
                        response.setResponseHeaders(java.util.Collections.singletonMap("Content-Security-Policy",
                            "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; "
                            + "worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
                            + "connect-src 'self' https: blob: data:; frame-src 'none'; object-src 'none'; "
                            + "base-uri 'none'; form-action 'none'"));
                        return response;
                    } catch (IOException ignored) { /* return local 404 */ }
                }
            } else if (!request.isForMainFrame() && "https".equals(uri.getScheme())) {
                return null; // dictionary and optional voice files
            }
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                java.util.Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
    }

    private static String mime(String file) {
        if (file.endsWith(".html")) return "text/html";
        if (file.endsWith(".js") || file.endsWith(".mjs")) return "text/javascript";
        if (file.endsWith(".wasm")) return "application/wasm";
        if (file.endsWith(".css")) return "text/css";
        if (file.endsWith(".woff2")) return "font/woff2";
        if (file.endsWith(".woff")) return "font/woff";
        return "application/octet-stream";
    }

    private final class BackupWriter {
        @JavascriptInterface public void save(String name, String json) {
            if (!"word-garden-family.json".equals(name) && !"word-garden-backup.json".equals(name)) return;
            runOnUiThread(() -> {
                if (pendingBackup != null || isFinishing()) return;
                pendingBackup = json;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json")
                        .putExtra(Intent.EXTRA_TITLE, name), SAVE);
                } catch (ActivityNotFoundException e) {
                    pendingBackup = null;
                    message("No file picker is available on this device.");
                }
            });
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (request == OPEN && pendingFile != null) {
            ClipData selection = result == RESULT_OK && data != null ? data.getClipData() : null;
            java.util.List<Uri> files = new java.util.ArrayList<>();
            if (selection != null) {
                for (int i = 0; i < selection.getItemCount(); i++) {
                    Uri item = selection.getItemAt(i).getUri();
                    if (item != null && "content".equals(item.getScheme())) files.add(item);
                }
            } else if (uri != null) {
                files.add(uri);
            }
            pendingFile.onReceiveValue(files.isEmpty() ? null : files.toArray(new Uri[0]));
            pendingFile = null;
        } else if (request == SAVE) {
            String json = pendingBackup;
            pendingBackup = null;
            if (uri == null) return;
            if (json == null) {
                message("Please export the backup again.");
                return;
            }
            Uri target = uri;
            new Thread(() -> {
                try (OutputStream output = getContentResolver().openOutputStream(target, "wt")) {
                    if (output == null) throw new IOException();
                    output.write(json.getBytes(StandardCharsets.UTF_8));
                } catch (IOException | SecurityException e) {
                    runOnUiThread(() -> message("Could not save backup. Try another folder."));
                    return;
                }
                runOnUiThread(() -> message("Backup saved."));
            }).start();
        }
    }

    private void message(String text) {
        Toast.makeText(this, text, Toast.LENGTH_LONG).show();
    }

    @Override protected void onPause() {
        speech.stop();
        web.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override protected void onDestroy() {
        speech.close();
        reader.close();
        web.destroy();
        super.onDestroy();
    }
}
