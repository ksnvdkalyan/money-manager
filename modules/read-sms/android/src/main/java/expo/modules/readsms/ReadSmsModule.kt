package expo.modules.readsms

import android.net.Uri
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Reads received text messages. It never changes, sends or deletes any. */
class ReadSmsModule : Module() {
  private val inbox = Uri.parse("content://sms/inbox")

  private fun <T> query(columns: Array<String>, where: String, args: Array<String>, order: String, limit: Int, row: (android.database.Cursor) -> T?): List<T> {
    val context = appContext.reactContext ?: throw CodedException("The app is still starting. Try again.")
    val out = mutableListOf<T>()
    context.contentResolver.query(inbox, columns, where, args, order)?.use {
      while (out.size < limit && it.moveToNext()) row(it)?.let(out::add)
    }
    return out
  }

  override fun definition() = ModuleDefinition {
    Name("ReadSms")

    /** Who sent messages since a time, without opening any message. */
    AsyncFunction("addresses") { since: Double ->
      query(arrayOf("address"), "date >= ?", arrayOf(since.toLong().toString()), "date DESC", Int.MAX_VALUE) { it.getString(0) }.distinct()
    }

    /** Messages since a time, newest first. With addresses, only messages from those senders are opened. */
    AsyncFunction("read") { since: Double, addresses: List<String>?, limit: Int ->
      val from = since.toLong().toString()
      // SQLite allows a limited number of values in one query.
      val groups = addresses?.chunked(400) ?: listOf(null)
      groups.flatMap { group ->
        val where = "date >= ?" + (group?.joinToString(",", " AND address IN (", ")") { "?" } ?: "")
        query(arrayOf("address", "body", "date"), where, arrayOf(from) + (group ?: emptyList()), "date DESC", limit) {
          val address = it.getString(0)
          val body = it.getString(1)
          if (address == null || body == null) null else mapOf("address" to address, "body" to body, "at" to it.getLong(2).toDouble())
        }
      }
    }
  }
}
