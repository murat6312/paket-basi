import CommonCrypto
import ExpoModulesCore

public class PasswordKeyModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PasswordKey")

    AsyncFunction("derive") { (password: Data, salt: Data, iterations: Int) throws -> Data in
      let length = kCCKeySizeAES256
      var key = [UInt8](repeating: 0, count: length)
      let status = password.withUnsafeBytes { passwordBytes in
        salt.withUnsafeBytes { saltBytes in
          CCKeyDerivationPBKDF(
            CCPBKDFAlgorithm(kCCPBKDF2),
            passwordBytes.bindMemory(to: CChar.self).baseAddress, password.count,
            saltBytes.bindMemory(to: UInt8.self).baseAddress, salt.count,
            CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256), UInt32(iterations),
            &key, length)
        }
      }
      guard status == kCCSuccess else { throw KeyDerivationException() }
      return Data(key)
    }
  }
}

final class KeyDerivationException: Exception, @unchecked Sendable {
  override var reason: String { "The key could not be derived from the password" }
}
