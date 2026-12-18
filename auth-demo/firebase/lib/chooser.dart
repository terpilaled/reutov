import 'package:flutter/foundation.dart';
import 'chooser_stub.dart' if (dart.library.js_interop) 'chooser_web.dart';

VoidCallback? get backToChooser => kIsWeb ? openChooser : null;
