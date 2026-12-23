package com.mehmetmetintekin.kuryedefteri.textreader

import android.content.Context
import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.math.atan2

class TextReaderModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  // One recognizer for the app's lifetime; ML Kit runs it on its own background threads.
  private val recognizer by lazy { TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS) }

  override fun definition() = ModuleDefinition {
    Name("TextReader")

    OnDestroy { recognizer.close() }

    AsyncFunction("recognize") { uri: String, promise: Promise ->
      val image = try {
        // Applies the EXIF rotation, so boxes match the upright photo.
        InputImage.fromFilePath(context, Uri.parse(uri))
      } catch (e: Exception) {
        promise.reject(CodedException("ERR_IMAGE", "Could not read image: ${e.message}", e))
        return@AsyncFunction
      }
      recognizer.process(image)
        .addOnSuccessListener { text ->
          val lines = text.textBlocks.flatMap { it.lines }.mapNotNull { line ->
            val box = line.boundingBox ?: return@mapNotNull null
            // Top-left and top-right corners in reading order: their slope is the tilt of the line.
            val corners = line.cornerPoints
            val angle = if (corners != null && corners.size >= 2) {
              Math.toDegrees(atan2((corners[1].y - corners[0].y).toDouble(), (corners[1].x - corners[0].x).toDouble()))
            } else 0.0
            mapOf(
              "text" to line.text,
              "x" to box.left,
              "y" to box.top,
              "w" to box.width(),
              "h" to box.height(),
              "angle" to angle,
            )
          }
          promise.resolve(mapOf("width" to image.width, "height" to image.height, "lines" to lines))
        }
        .addOnFailureListener { e ->
          promise.reject(CodedException("ERR_OCR", "Text recognition failed: ${e.message}", e))
        }
    }
  }
}
