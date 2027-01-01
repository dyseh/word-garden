package com.dyseh.wordgarden;

import android.content.Context;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;

public final class GardenSpeech extends UtteranceProgressListener {
    private final WebView web;
    private final TextToSpeech engine;
    private final Map<String, Voice> choices = new HashMap<>();
    private volatile String list = "[]";
    private boolean closed;
    private String current;

    GardenSpeech(Context context, WebView view) {
        web = view;
        engine = new TextToSpeech(context, status -> web.post(() -> init(status)));
    }

    private void init(int status) {
        if (closed || status != TextToSpeech.SUCCESS) return;
        engine.setOnUtteranceProgressListener(this);
        Set<Voice> voices = engine.getVoices();
        if (voices == null) return;
        JSONArray result = new JSONArray();
        for (Voice voice : voices) {
            if (!"en".equals(voice.getLocale().getLanguage())) continue;
            String name = voice.getName();
            try {
                result.put(new JSONObject()
                    .put("name", name).put("voiceURI", name)
                    .put("lang", voice.getLocale().toLanguageTag())
                    .put("localService", !voice.isNetworkConnectionRequired()));
                choices.put(name, voice);
            } catch (JSONException ignored) { /* skip unusable voice */ }
        }
        list = result.toString();
        web.evaluateJavascript("window.dispatchEvent(new Event('gardenvoices'))", null);
    }

    @JavascriptInterface public String voices() { return list; }

    @JavascriptInterface public void speak(String id, String text, String name, double rate, boolean online) {
        web.post(() -> {
            if (closed) return;
            current = id;
            Voice voice = choices.get(name);
            if (voice == null || (voice.isNetworkConnectionRequired() && !online)
                || text.length() > TextToSpeech.getMaxSpeechInputLength()
                || engine.setVoice(voice) != TextToSpeech.SUCCESS
                || engine.setSpeechRate((float)rate) != TextToSpeech.SUCCESS
                || engine.speak(text, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) {
                onError(id);
            }
        });
    }

    @JavascriptInterface public void cancel() { web.post(this::stop); }

    void stop() {
        if (closed || current == null) return;
        String id = current;
        current = null;
        engine.stop();
        onDone(id);
    }

    void close() {
        closed = true;
        engine.shutdown();
    }

    private void send(String id, String status) {
        web.post(() -> {
            if (closed) return;
            if (!"start".equals(status) && id.equals(current)) current = null;
            web.evaluateJavascript("window.dispatchEvent(new CustomEvent('gardenspeech',{detail:{id:"
                + JSONObject.quote(id) + ",status:" + JSONObject.quote(status) + "}}))", null);
        });
    }

    @Override public void onStart(String id) { send(id, "start"); }
    @Override public void onDone(String id) { send(id, "end"); }
    @Override public void onError(String id) { send(id, "error"); }
}
