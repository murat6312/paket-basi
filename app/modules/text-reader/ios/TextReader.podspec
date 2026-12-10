Pod::Spec.new do |s|
  s.name           = 'TextReader'
  s.version        = '0.1.0'
  s.summary        = 'On-device text recognition for receipts and screenshots'
  s.description    = 'Reads printed text lines with their positions using Apple Vision.'
  s.author         = 'Murat Baris Tekin'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.license        = 'MIT'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'Vision', 'UIKit'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
