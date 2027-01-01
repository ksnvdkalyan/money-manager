package expo.modules.pinwidget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Asks the launcher to place one of the expo-widgets widgets. Returns false if the launcher cannot. */
class PinWidgetModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PinWidget")

    Function("pin") { name: String ->
      val context = appContext.reactContext ?: return@Function false
      val manager = AppWidgetManager.getInstance(context)
      val provider = ComponentName(context.packageName, "${context.packageName}.${name}Provider")
      manager.isRequestPinAppWidgetSupported && manager.requestPinAppWidget(provider, null, null)
    }
  }
}
