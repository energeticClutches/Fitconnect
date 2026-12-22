package expo.modules.fitconnectsteptracker

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews
import java.text.NumberFormat

/**
 * Home-screen widget with today's steps against the goal.
 *
 * It reads the app's own database, so it can never disagree with the Steps screen. The
 * tracking service refreshes it as steps arrive; the half-hourly system update covers the
 * change of day.
 */
class StepsWidget : AppWidgetProvider() {

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { manager.updateAppWidget(it, views(context)) }
    }

    companion object {
        /** Redraws every placed widget. Opens the database, so call it from the tracker's process only. */
        fun refresh(context: Context) {
            val ids = placed(context)
            if (ids.isNotEmpty()) AppWidgetManager.getInstance(context).updateAppWidget(ids, views(context))
        }

        /** Asks the tracker's process to redraw. This is the one the app itself uses. */
        fun requestRefresh(context: Context) {
            val ids = placed(context)
            if (ids.isEmpty()) return
            context.sendBroadcast(
                Intent(context, StepsWidget::class.java)
                    .setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
                    .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
            )
        }

        private fun placed(context: Context): IntArray =
            AppWidgetManager.getInstance(context)?.getAppWidgetIds(ComponentName(context, StepsWidget::class.java)) ?: IntArray(0)

        private fun views(context: Context): RemoteViews {
            val db = SQLiteHelper(context)
            val today = try { db.today() } finally { db.close() }
            val number = NumberFormat.getIntegerInstance()
            val views = RemoteViews(context.packageName, R.layout.fitconnect_steps_widget)

            views.setTextViewText(R.id.fitconnect_widget_steps, number.format(today.steps))
            views.setTextViewText(
                R.id.fitconnect_widget_goal,
                when {
                    !StepPermission.granted(context) -> context.getString(R.string.fitconnect_widget_off)
                    today.steps >= today.goal -> context.getString(R.string.fitconnect_widget_reached, number.format(today.goal))
                    else -> context.getString(R.string.fitconnect_widget_goal, number.format(today.goal))
                }
            )
            views.setProgressBar(R.id.fitconnect_widget_progress, 100, today.percent, false)

            val open = Intent(Intent.ACTION_VIEW, Uri.parse("fitconnect:///steps")).setPackage(context.packageName)
            views.setOnClickPendingIntent(
                R.id.fitconnect_widget,
                PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            )
            return views
        }
    }
}
