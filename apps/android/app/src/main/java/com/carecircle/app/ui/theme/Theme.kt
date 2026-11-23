package com.carecircle.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val PineGreen = Color(0xFF0B6E4F)
val PineDeep = Color(0xFF08543C)
val PineTint = Color(0xFFDFF3EA)
val ClinicalNavy = Color(0xFF1C5D8C)
val NavyDeep = Color(0xFF14476B)
val NavyTint = Color(0xFFE3EEF6)
val PaperWhite = Color(0xFFFFFFFF)
val MistSurface = Color(0xFFF5F8FA)
val InkPrimary = Color(0xFF14202B)
val CrimsonDanger = Color(0xFFA8231A)
val CrimsonTint = Color(0xFFFCE9E7)

private val LightColors = lightColorScheme(
    primary = PineGreen,
    onPrimary = Color.White,
    primaryContainer = PineTint,
    onPrimaryContainer = PineDeep,
    secondary = ClinicalNavy,
    onSecondary = Color.White,
    secondaryContainer = NavyTint,
    onSecondaryContainer = NavyDeep,
    background = PaperWhite,
    onBackground = InkPrimary,
    surface = MistSurface,
    onSurface = InkPrimary,
    error = CrimsonDanger,
    errorContainer = CrimsonTint
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFF4CC294),
    onPrimary = Color(0xFF08543C),
    primaryContainer = Color(0xFF123A2C),
    onPrimaryContainer = Color(0xFF6FD3AC),
    secondary = Color(0xFF7FB6DE),
    onSecondary = Color(0xFF12314A),
    background = Color(0xFF101820),
    onBackground = Color(0xFFF2F6F9),
    surface = Color(0xFF182430),
    onSurface = Color(0xFFF2F6F9),
    error = Color(0xFFFF9A90),
    errorContainer = Color(0xFF3A1512)
)

@Composable
fun CareCircleTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        content = content
    )
}
