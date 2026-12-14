// Lets the game draw edge to edge in landscape, including the camera-cutout side,
// and makes the window background dark so no light strip ever shows behind it.
const { withAndroidStyles, AndroidConfig } = require('expo/config-plugins');

module.exports = function withFullscreenCutout(config) {
  return withAndroidStyles(config, (cfg) => {
    const styles = cfg.modResults;
    const theme = AndroidConfig.Styles.getAppThemeGroup?.() ?? { name: 'AppTheme', parent: 'Theme.AppCompat.DayNight.NoActionBar' };
    const set = (name, value) => {
      cfg.modResults = AndroidConfig.Styles.assignStylesValue(cfg.modResults, {
        add: true,
        parent: theme,
        name,
        value,
        targetApi: name.includes('Cutout') ? '27' : undefined,
      });
    };
    set('android:windowLayoutInDisplayCutoutMode', 'always');
    set('android:windowBackground', '#0f172a');
    return cfg;
  });
};
