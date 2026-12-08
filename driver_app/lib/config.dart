/// Values come from --dart-define at build time. Never hard-code keys.
class Config {
  static const supabaseUrl = String.fromEnvironment('SUPABASE_URL');
  static const supabaseKey = String.fromEnvironment('SUPABASE_ANON_KEY');
  static const demoDriverEmail =
      String.fromEnvironment('DEMO_DRIVER_EMAIL', defaultValue: 'driver@convoyr-demo.app');
  static const demoDriverPassword = String.fromEnvironment('DEMO_DRIVER_PASSWORD');
  static const dispatchPhone = String.fromEnvironment('DISPATCH_PHONE', defaultValue: '+12145550100');

  static bool get isConfigured => supabaseUrl.isNotEmpty && supabaseKey.isNotEmpty;
}
