Pod::Spec.new do |s|
  s.name           = 'Shortcuts'
  s.version        = '0.1.0'
  s.summary        = 'Reads the home screen shortcut that opened the app'
  s.description    = 'Keeps the link of the tapped shortcut until the app asks for it.'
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
