import java.util.Properties

plugins { id("com.android.application") }

val game = "last-crumb.grandmarigold.workers.dev"
val signing = Properties().apply { rootProject.file("signing/signing.properties").takeIf { it.exists() }?.inputStream()?.use { load(it) } }

android {
    namespace = "game.lastcrumb.app"
    compileSdk = 36
    defaultConfig {
        applicationId = "game.lastcrumb.app"
        minSdk = 24
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"
        manifestPlaceholders["host"] = game
        resValue("string", "asset_statements", """[{ \"relation\": [\"delegate_permission/common.handle_all_urls\"], \"target\": { \"namespace\": \"web\", \"site\": \"https://$game\" } }]""")
    }
    buildFeatures { resValues = true }
    signingConfigs {
        create("release") {
            storeFile = rootProject.file("signing/release.keystore")
            storePassword = signing.getProperty("password")
            keyAlias = "lastcrumb"
            keyPassword = signing.getProperty("password")
        }
    }
    buildTypes { release { signingConfig = signingConfigs["release"] } }
}

dependencies { implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.8.0") }
