const {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

function getPackageDir(projectRoot, pkgName) {
  const rel = pkgName.replace(/\./g, path.sep);
  return path.join(projectRoot, "android", "app", "src", "main", "java", rel);
}

function buildOverlayServiceKt(pkgName) {
  return `package ${pkgName}

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.TextView
import androidx.core.content.ContextCompat
import kotlin.math.abs

class KuralOverlayService : Service() {
  private var windowManager: WindowManager? = null
  private var overlayView: View? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    val hasMic = ContextCompat.checkSelfPermission(
      this,
      Manifest.permission.RECORD_AUDIO
    ) == PackageManager.PERMISSION_GRANTED
    val hasOverlay = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(this)
    if (!hasMic || !hasOverlay) {
      stopSelf()
      return
    }
    startForegroundNotification()
    showFloatingBubble()
  }

  private fun startForegroundNotification() {
    val channelId = "kural_overlay_channel"
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        channelId,
        "KURAL Floating Mic",
        NotificationManager.IMPORTANCE_LOW
      )
      val mgr = getSystemService(NotificationManager::class.java)
      mgr?.createNotificationChannel(channel)
    }

    val openIntent = packageManager.getLaunchIntentForPackage(packageName)
    val pendingIntent = PendingIntent.getActivity(
      this,
      0,
      openIntent,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )

    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, channelId)
    } else {
      Notification.Builder(this)
    }

    val notification = builder
      .setContentTitle("KURAL Floating Mic Active")
      .setContentText("Tap the floating bubble anywhere to dictate")
      .setSmallIcon(applicationInfo.icon)
      .setContentIntent(pendingIntent)
      .setOngoing(true)
      .build()

    startForeground(4109, notification)
  }

  private fun showFloatingBubble() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(this)) {
      stopSelf()
      return
    }

    windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
    val density = resources.displayMetrics.density
    val sizePx = (56 * density).toInt()

    val container = FrameLayout(this)
    val bg = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(Color.parseColor("#FF7A00"))
      setStroke((2 * density).toInt(), Color.WHITE)
    }
    container.background = bg

    val label = TextView(this).apply {
      text = "K"
      setTextColor(Color.WHITE)
      textSize = 20f
      gravity = Gravity.CENTER
    }
    container.addView(label, FrameLayout.LayoutParams(sizePx, sizePx))

    val layoutFlag = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    } else {
      @Suppress("DEPRECATION")
      WindowManager.LayoutParams.TYPE_PHONE
    }

    val params = WindowManager.LayoutParams(
      sizePx,
      sizePx,
      layoutFlag,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
      PixelFormat.TRANSLUCENT
    ).apply {
      gravity = Gravity.TOP or Gravity.START
      x = resources.displayMetrics.widthPixels - sizePx - (16 * density).toInt()
      y = (resources.displayMetrics.heightPixels * 0.42).toInt()
    }

    var initX = 0
    var initY = 0
    var touchX = 0f
    var touchY = 0f

    container.setOnTouchListener { _, event ->
      when (event.action) {
        MotionEvent.ACTION_DOWN -> {
          initX = params.x
          initY = params.y
          touchX = event.rawX
          touchY = event.rawY
          true
        }
        MotionEvent.ACTION_MOVE -> {
          params.x = initX + (event.rawX - touchX).toInt()
          params.y = initY + (event.rawY - touchY).toInt()
          windowManager?.updateViewLayout(container, params)
          true
        }
        MotionEvent.ACTION_UP -> {
          if (abs(event.rawX - touchX) < 12 && abs(event.rawY - touchY) < 12) {
            val launch = Intent(Intent.ACTION_VIEW, Uri.parse("kural://")).apply {
              addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            }
            startActivity(launch)
          }
          true
        }
        else -> false
      }
    }

    overlayView = container
    windowManager?.addView(container, params)
  }

  override fun onDestroy() {
    super.onDestroy()
    overlayView?.let {
      windowManager?.removeView(it)
      overlayView = null
    }
  }
}
`;
}

function buildOverlayModuleKt(pkgName) {
  return `package ${pkgName}

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class KuralOverlayModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "KuralOverlay"

  @ReactMethod
  fun canDrawOverlays(promise: Promise) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      promise.resolve(Settings.canDrawOverlays(reactContext))
    } else {
      promise.resolve(true)
    }
  }

  @ReactMethod
  fun requestOverlayPermission(promise: Promise) {
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(reactContext)) {
        val intent = Intent(
          Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
          Uri.parse("package:" + reactContext.packageName)
        ).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        reactContext.startActivity(intent)
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("OVERLAY_PERMISSION_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun startOverlay(promise: Promise) {
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(reactContext)) {
        promise.resolve(false)
        return
      }
      val intent = Intent(reactContext, KuralOverlayService::class.java)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        reactContext.startForegroundService(intent)
      } else {
        reactContext.startService(intent)
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("OVERLAY_START_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun stopOverlay(promise: Promise) {
    try {
      val intent = Intent(reactContext, KuralOverlayService::class.java)
      reactContext.stopService(intent)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("OVERLAY_STOP_ERROR", e.message, e)
    }
  }
}
`;
}

function buildOverlayPackageKt(pkgName) {
  return `package ${pkgName}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class KuralOverlayPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(KuralOverlayModule(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
`;
}

module.exports = function withKuralFloatingOverlay(config) {
  const pkgName = config.android?.package || "com.vinodhan.myvoice";

  config = withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    const app = manifest.application?.[0];
    if (app) {
      app.service = app.service || [];
      const hasService = app.service.some(
        (s) => s.$?.["android:name"] === ".KuralOverlayService"
      );
      if (!hasService) {
        app.service.push({
          $: {
            "android:name": ".KuralOverlayService",
            "android:exported": "false",
            "android:foregroundServiceType": "microphone",
          },
        });
      }
    }
    return cfg;
  });

  config = withDangerousMod(config, [
    "android",
    async (cfg) => {
      const targetDir = getPackageDir(cfg.modRequest.projectRoot, pkgName);
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(path.join(targetDir, "KuralOverlayService.kt"), buildOverlayServiceKt(pkgName));
      fs.writeFileSync(path.join(targetDir, "KuralOverlayModule.kt"), buildOverlayModuleKt(pkgName));
      fs.writeFileSync(path.join(targetDir, "KuralOverlayPackage.kt"), buildOverlayPackageKt(pkgName));
      return cfg;
    },
  ]);

  config = withMainApplication(config, (cfg) => {
    let contents = cfg.modResults.contents;
    if (!contents.includes("KuralOverlayPackage")) {
      contents = contents.replace(
        "packages.apply {",
        "packages.apply {\n              add(KuralOverlayPackage())"
      );
      cfg.modResults.contents = contents;
    }
    return cfg;
  });

  return config;
};
