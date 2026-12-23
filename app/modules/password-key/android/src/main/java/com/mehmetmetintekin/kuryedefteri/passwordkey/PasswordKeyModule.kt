package com.mehmetmetintekin.kuryedefteri.passwordkey

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec
import kotlin.experimental.xor

class PasswordKeyModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PasswordKey")

    AsyncFunction("derive") { password: ByteArray, salt: ByteArray, iterations: Int ->
      derive(password, salt, iterations)
    }
  }

  // Android has "PBKDF2WithHmacSHA256" only from version 8 on; this app also runs on 7.
  // The key is as long as one SHA-256 block, so only the first PBKDF2 block is needed.
  private fun derive(password: ByteArray, salt: ByteArray, iterations: Int): ByteArray {
    val mac = Mac.getInstance("HmacSHA256")
    mac.init(SecretKeySpec(password, "HmacSHA256"))
    mac.update(salt)
    var round = mac.doFinal(byteArrayOf(0, 0, 0, 1))
    val key = round.copyOf()
    repeat(iterations - 1) {
      round = mac.doFinal(round)
      for (i in key.indices) key[i] = key[i] xor round[i]
    }
    return key
  }
}
