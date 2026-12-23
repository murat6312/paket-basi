Pod::Spec.new do |s|
  s.name           = 'PasswordKey'
  s.version        = '0.1.0'
  s.summary        = 'Turns a backup password into an encryption key'
  s.description    = 'PBKDF2-HMAC-SHA256 with CommonCrypto.'
  s.author         = 'Murat Baris Tekin'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
