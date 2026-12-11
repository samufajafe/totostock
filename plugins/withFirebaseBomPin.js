const { withProjectBuildGradle } = require('expo/config-plugins');

/**
 * Pin the Firebase Android BoM to 34.19.0 in the root android/build.gradle.
 *
 * Why: @react-native-firebase v27 defaults to BoM 35.x, whose
 * firebase-auth ships Kotlin 2.4 metadata. Expo SDK 58 compiles with
 * Kotlin 2.2, so :react-native-firebase_auth:compile*Kotlin fails with
 * "Module was compiled with an incompatible version of Kotlin".
 * BoM 34.19.0 is the last line built with Kotlin <= 2.2 and is the
 * documented override for the v27 packages.
 *
 * Remove this pin once the Expo SDK in use ships Kotlin >= 2.4.
 * See https://github.com/invertase/react-native-firebase/issues/9418
 */
function withFirebaseBomPin(config) {
  return withProjectBuildGradle(config, (config) => {
    if (config.modResults.language === 'groovy') {
      const snippet = [
        '// Firebase BoM pin for Kotlin 2.2 compat (see plugins/withFirebaseBomPin.js)',
        'project.ext {',
        "  set('react-native', [versions: [firebase: [bom: '34.19.0']]])",
        '}',
        '',
      ].join('\n');
      if (!config.modResults.contents.includes('34.19.0')) {
        config.modResults.contents = config.modResults.contents.replace(
          /^allprojects\s*{/m,
          `${snippet}allprojects {`,
        );
      }
    }
    return config;
  });
}

module.exports = withFirebaseBomPin;
