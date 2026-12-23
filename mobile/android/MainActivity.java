package com.lazystack.pocket;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Shows the built web app from the APK's assets. Nothing is loaded from the network. */
public final class MainActivity extends Activity {
  /** .invalid can never be a real site, so storage and pages belong to this app only. */
  private static final String HOST = "pocket.lazystack.invalid";
  private static final int DARK = Color.rgb(5, 5, 5);
  private WebView web;
  private FrameLayout root;
  private static final int SAVE = 1;
  /** Waits here while the user chooses where to save. */
  private String pending;

  @SuppressLint("SetJavaScriptEnabled")
  @Override protected void onCreate(Bundle saved) {
    super.onCreate(saved);
    if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
    root = new FrameLayout(this);
    root.setBackgroundColor(DARK);
    web = new WebView(this);
    web.setBackgroundColor(DARK);
    root.addView(web);
    setContentView(root);
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      // Keeps the page clear of the bars, the camera cut-out and the keyboard.
      root.setOnApplyWindowInsetsListener((view, insets) -> {
        Insets edge = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
        view.setPadding(edge.left, edge.top, edge.right, edge.bottom);
        return WindowInsets.CONSUMED;
      });
    }
    WebSettings settings = web.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    settings.setTextZoom(Math.round(100 * Math.min(1.3f, getResources().getConfiguration().fontScale)));
    web.addJavascriptInterface(new Shell(), "LazyStackShell");
    web.setWebViewClient(new Files());
    if (saved == null || web.restoreState(saved) == null) web.loadUrl("https://" + HOST + "/index.html");
  }

  @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
  /** Back closes an open sheet first (see phone.ts), then goes back a page, then leaves. */
  @Override public void onBackPressed() {
    web.evaluateJavascript("!!(window.closeSheet && window.closeSheet())", closed -> {
      if ("true".equals(closed)) return;
      if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    });
  }
  @Override protected void onDestroy() { root.removeView(web); web.destroy(); super.onDestroy(); }

  @Override protected void onActivityResult(int request, int result, Intent data) {
    super.onActivityResult(request, result, data);
    String text = pending;
    pending = null;
    if (request != SAVE || result != RESULT_OK || data == null || data.getData() == null || text == null) return;
    try (OutputStream out = getContentResolver().openOutputStream(data.getData(), "wt")) {
      out.write(text.getBytes(StandardCharsets.UTF_8));
    } catch (IOException | RuntimeException failed) { Toast.makeText(this, "The file could not be saved.", Toast.LENGTH_LONG).show(); }
  }

  private final class Files extends WebViewClient {
    @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
      Uri url = request.getUrl();
      String path = url.getPath() == null || url.getPath().equals("/") ? "index.html" : url.getPath().substring(1);
      if (HOST.equals(url.getHost()) && !path.contains("..")) {
        try {
          String type = path.endsWith(".js") ? "text/javascript" : path.endsWith(".woff2") ? "font/woff2" : MimeTypeMap.getSingleton().getMimeTypeFromExtension(MimeTypeMap.getFileExtensionFromUrl(path));
          return new WebResourceResponse(type == null ? "application/octet-stream" : type, "utf-8", getAssets().open("www/" + path));
        } catch (IOException missing) { /* 404 below */ }
      }
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
    }

    @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
      Uri url = request.getUrl();
      if (HOST.equals(url.getHost())) return false;
      if ("https".equals(url.getScheme())) open(new Intent(Intent.ACTION_VIEW, url));
      return true;
    }
  }

  private void open(Intent intent) { try { startActivity(intent); } catch (ActivityNotFoundException none) { /* no browser installed */ } }

  private final class Shell {
    @JavascriptInterface public void setLight(boolean light) {
      runOnUiThread(() -> {
        root.setBackgroundColor(light ? Color.WHITE : DARK);
        web.setBackgroundColor(light ? Color.WHITE : DARK);
        int flags = light ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | (Build.VERSION.SDK_INT >= 26 ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0) : 0;
        root.setSystemUiVisibility(flags);
      });
    }

    @JavascriptInterface public void share(String title, String text) {
      runOnUiThread(() -> open(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TITLE, title).putExtra(Intent.EXTRA_TEXT, text), null)));
    }

    @JavascriptInterface public void save(String name, String type, String text) {
      runOnUiThread(() -> {
        pending = text;
        try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name), SAVE); }
        catch (ActivityNotFoundException none) { pending = null; Toast.makeText(MainActivity.this, "This phone has no app to save files with.", Toast.LENGTH_LONG).show(); }
      });
    }
  }
}
