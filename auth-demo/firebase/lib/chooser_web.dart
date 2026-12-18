import 'package:web/web.dart' as web;

void openChooser() {
  web.window.location.assign(Uri.base.resolve('../../').toString());
}
