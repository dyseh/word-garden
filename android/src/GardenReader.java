package com.dyseh.wordgarden;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import org.json.JSONObject;

/** Only receives the user's cropped pixels, never file paths or content URIs. */
public final class GardenReader {
    private final WebView web;
    private TextRecognizer reader;
    private boolean closed;

    GardenReader(WebView web) {
        this.web = web;
    }

    // WebView calls JavascriptInterface methods on its own background thread.
    @JavascriptInterface public synchronized void read(String id, String jpeg) {
        if (closed) return;
        Bitmap bitmap = null;
        try {
            if (jpeg.length() > 16_000_000) throw new IllegalArgumentException();
            byte[] bytes = Base64.decode(jpeg, Base64.DEFAULT);
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(bytes, 0, bytes.length, bounds);
            if (bounds.outWidth > 2400 || bounds.outHeight > 2400) throw new IllegalArgumentException();
            bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
            if (bitmap == null) throw new IllegalArgumentException();
            if (reader == null) reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
            Bitmap page = bitmap;
            reader.process(InputImage.fromBitmap(page, 0)).addOnCompleteListener(task -> {
                page.recycle();
                deliver(id, task.isSuccessful() ? task.getResult().getText() : null);
            });
        } catch (RuntimeException e) {
            if (bitmap != null) bitmap.recycle();
            deliver(id, null);
        }
    }

    private void deliver(String id, String text) {
        web.post(() -> {
            if (closed) return;
            String result = text == null ? "null" : JSONObject.quote(text);
            web.evaluateJavascript("window.dispatchEvent(new CustomEvent('gardenread',{detail:{id:"
                + JSONObject.quote(id) + ",text:" + result + "}}))", null);
        });
    }

    synchronized void close() {
        closed = true;
        if (reader != null) reader.close();
    }
}
