package com.carecircle.app

import android.graphics.BitmapFactory
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.carecircle.app.ai.HybridAiService
import com.carecircle.app.ocr.DocumentExtractor
import com.carecircle.app.store.CareDatabase
import com.carecircle.app.store.RecordEntity
import com.carecircle.app.ui.theme.CareCircleTheme
import com.google.firebase.Firebase
import com.google.firebase.appcheck.appCheck
import com.google.firebase.appcheck.debug.DebugAppCheckProviderFactory
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.Instant
import java.util.UUID

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Firebase.appCheck.installAppCheckProviderFactory(
            DebugAppCheckProviderFactory.getInstance()
        )
        setContent {
            CareCircleTheme {
                CareCircleApp()
            }
        }
    }
}

private const val SAMPLE_DISCHARGE_TEXT =
    "RIVERBEND MEDICAL CENTER - DISCHARGE SUMMARY\n" +
        "Patient: Margaret Chen (Synthetic)\n" +
        "Medications:\n" +
        "- Prednisone 40 mg: one tablet by mouth once daily for 5 days\n" +
        "- Albuterol inhaler 90 mcg: inhale 2 puffs every 4 to 6 hours as needed\n" +
        "Follow-up: Dr. Amara Okafor (Pulmonology) on 2026-10-23."

@Composable
fun CareCircleApp() {
    var tab by remember { mutableStateOf("overview") }
    val context = LocalContext.current
    val db = remember { CareDatabase.getInstance(context) }
    var records by remember { mutableStateOf<List<RecordEntity>>(emptyList()) }

    LaunchedEffect(tab) {
        records = db.recordDao().listAll()
    }

    Scaffold(
        bottomBar = {
            NavigationBar {
                NavigationBarItem(
                    selected = tab == "overview",
                    onClick = { tab = "overview" },
                    icon = {},
                    label = { Text("Overview") }
                )
                NavigationBarItem(
                    selected = tab == "capture",
                    onClick = { tab = "capture" },
                    icon = {},
                    label = { Text("Capture") }
                )
                NavigationBarItem(
                    selected = tab == "reconcile",
                    onClick = { tab = "reconcile" },
                    icon = {},
                    label = { Text("Reconcile") }
                )
            }
        }
    ) { padding ->
        Surface(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            color = MaterialTheme.colorScheme.background
        ) {
            when (tab) {
                "overview" -> OverviewScreen(records = records, onCapture = { tab = "capture" })
                "capture" -> CaptureScreen(db = db, onSaved = { tab = "overview" })
                "reconcile" -> ReconcileScreen()
            }
        }
    }
}

@Composable
fun OverviewScreen(records: List<RecordEntity>, onCapture: () -> Unit) {
    Column(modifier = Modifier.padding(16.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text("CareCircle", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
            Button(onClick = onCapture) { Text("Capture") }
        }
        Spacer(Modifier.height(12.dp))
        HorizontalDivider()
        LazyColumn {
            if (records.isEmpty()) {
                item {
                    Text(
                        "Synthetic demo ready. Tap Capture to import a PDF/image or load a synthetic sample offline.",
                        modifier = Modifier.padding(vertical = 16.dp)
                    )
                }
            }
            items(records) { rec ->
                Column(modifier = Modifier.padding(vertical = 12.dp)) {
                    Text(rec.title, fontWeight = FontWeight.SemiBold)
                    Text("source: ${rec.inferenceSource}", color = MaterialTheme.colorScheme.primary)
                    Text(rec.summary)
                }
                HorizontalDivider()
            }
        }
    }
}

@Composable
fun CaptureScreen(db: CareDatabase, onSaved: () -> Unit) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var rawText by remember { mutableStateOf("") }
    var confirmed by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf<String?>(null) }
    var pendingCloudText by remember { mutableStateOf<String?>(null) }

    val docPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            status = "Extracting text locally via ML Kit (zero upload)..."
            try {
                val mime = context.contentResolver.getType(uri) ?: ""
                val extracted = withContext(Dispatchers.IO) {
                    if (mime.contains("pdf") || uri.toString().lowercase().endsWith(".pdf")) {
                        DocumentExtractor.extractFromPdfUri(context, uri)
                    } else {
                        context.contentResolver.openInputStream(uri)?.use { stream ->
                            val bmp = BitmapFactory.decodeStream(stream)
                                ?: throw IllegalArgumentException("Unable to decode image")
                            val text = DocumentExtractor.extractFromBitmap(bmp)
                            bmp.recycle()
                            text
                        } ?: ""
                    }
                }
                rawText = extracted
                confirmed = false
                status = if (extracted.isBlank()) {
                    "No text detected locally; paste text or load sample."
                } else {
                    "Extracted locally via ML Kit. Confirm text before AI."
                }
            } catch (e: Exception) {
                status = "Local extraction failed: ${e.message}"
            }
        }
    }

    Column(
        modifier = Modifier
            .padding(16.dp)
            .verticalScroll(rememberScrollState())
    ) {
        Text("Capture Care Document", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(
                onClick = { docPicker.launch(arrayOf("application/pdf", "image/*")) }
            ) { Text("Import PDF / Image") }

            OutlinedButton(
                onClick = {
                    rawText = SAMPLE_DISCHARGE_TEXT
                    confirmed = false
                    status = "Loaded synthetic discharge note. Tap 1. Confirm Text."
                }
            ) { Text("Load Sample") }
        }
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = rawText,
            onValueChange = {
                rawText = it
                confirmed = false
            },
            label = { Text("Document Text (synthetic only)") },
            modifier = Modifier
                .fillMaxWidth()
                .height(170.dp)
        )
        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(
                enabled = rawText.isNotBlank(),
                onClick = {
                    if (rawText.isNotBlank()) {
                        confirmed = true
                        status = "Text confirmed. Ready for on-device AI or manual save."
                    }
                }
            ) { Text("1. Confirm Text") }

            Button(
                enabled = confirmed,
                onClick = {
                    scope.launch {
                        try {
                            status = "Running ONLY_ON_DEVICE..."
                            val res = HybridAiService.summarizeOnDevice(rawText)
                            val now = Instant.now().toString()
                            db.recordDao().upsert(
                                RecordEntity(
                                    id = UUID.randomUUID().toString(),
                                    circleId = null,
                                    docType = "discharge",
                                    title = "On-Device Summary",
                                    summary = res.jsonText,
                                    readingLevel = "plain",
                                    inferenceSource = res.inferenceSource,
                                    cloudConsentLogId = null,
                                    syncState = "local",
                                    createdAt = now,
                                    updatedAt = now
                                )
                            )
                            onSaved()
                        } catch (_: Exception) {
                            status = null
                            pendingCloudText = rawText
                        }
                    }
                }
            ) { Text("2. Summarize On-Device") }
        }
        Spacer(Modifier.height(8.dp))
        OutlinedButton(
            enabled = rawText.isNotBlank(),
            onClick = {
                scope.launch {
                    val now = Instant.now().toString()
                    db.recordDao().upsert(
                        RecordEntity(
                            id = UUID.randomUUID().toString(),
                            circleId = null,
                            docType = "discharge",
                            title = "Riverbend Discharge (Manual)",
                            summary = rawText.trim().take(280),
                            readingLevel = "plain",
                            inferenceSource = "manual",
                            cloudConsentLogId = null,
                            syncState = "local",
                            createdAt = now,
                            updatedAt = now
                        )
                    )
                    onSaved()
                }
            }
        ) { Text("Save Manually (No AI)") }

        status?.let { Text(it, modifier = Modifier.padding(top = 8.dp)) }
    }

    pendingCloudText?.let { textToSend ->
        AlertDialog(
            onDismissRequest = { pendingCloudText = null },
            title = { Text("Explicit Cloud Consent Required (OD-1)") },
            text = { Text("On-device model unavailable. Send this text to Cloud Gemini?\n\n$textToSend") },
            confirmButton = {
                Button(onClick = {
                    pendingCloudText = null
                    scope.launch {
                        val consentId = UUID.randomUUID().toString()
                        val res = HybridAiService.summarizeInCloud(textToSend, consentId)
                        val now = Instant.now().toString()
                        db.recordDao().upsert(
                            RecordEntity(
                                id = UUID.randomUUID().toString(),
                                circleId = null,
                                docType = "discharge",
                                title = "Cloud-Assisted Summary",
                                summary = res.jsonText,
                                readingLevel = "plain",
                                inferenceSource = res.inferenceSource,
                                cloudConsentLogId = consentId,
                                syncState = "local",
                                createdAt = now,
                                updatedAt = now
                            )
                        )
                        onSaved()
                    }
                }) { Text("Send This Text") }
            },
            dismissButton = {
                TextButton(onClick = { pendingCloudText = null }) { Text("Cancel") }
            }
        )
    }
}

@Composable
fun ReconcileScreen() {
    var ranDemo by remember { mutableStateOf(false) }
    Column(
        modifier = Modifier
            .padding(16.dp)
            .verticalScroll(rememberScrollState())
    ) {
        Text("EOB & Bill Reconciliation", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(8.dp))
        Button(onClick = { ranDemo = true }) { Text("Run $340 Mismatch Demo") }
        Spacer(Modifier.height(12.dp))
        if (ranDemo) {
            Text("Net Difference: $340.00", fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.error)
            Spacer(Modifier.height(6.dp))
            Text("Laboratory services (CPT 80053): Provider billed $340.00 vs EOB patient owes $0.00.")
            Spacer(Modifier.height(12.dp))
            HorizontalDivider()
            Spacer(Modifier.height(8.dp))
            Text("Five Innocent Explanation Checks", fontWeight = FontWeight.SemiBold)
            Text("• MODIFIER_VARIANCE: VERIFY")
            Text("• BUNDLING_PACKAGING: CLEAR")
            Text("• PLACE_OF_SERVICE: VERIFY")
            Text("• NETWORK_PLAN_TIER: VERIFY")
            Text("• EFFECTIVE_DATE_DRIFT: CLEAR")
        } else {
            Text("Tap Run $340 Mismatch Demo to compare the synthetic bill against the EOB in integer cents.")
        }
    }
}
