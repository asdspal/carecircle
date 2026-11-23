package com.carecircle.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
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
import com.carecircle.app.store.CareDatabase
import com.carecircle.app.store.RecordEntity
import com.carecircle.app.ui.theme.CareCircleTheme
import com.google.firebase.Firebase
import com.google.firebase.appcheck.appCheck
import com.google.firebase.appcheck.debug.DebugAppCheckProviderFactory
import kotlinx.coroutines.launch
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
                        "Synthetic demo ready. Tap Capture to summarize a document on-device.",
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
    val scope = rememberCoroutineScope()
    var rawText by remember { mutableStateOf("") }
    var confirmed by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf<String?>(null) }
    var pendingCloudText by remember { mutableStateOf<String?>(null) }

    Column(modifier = Modifier.padding(16.dp)) {
        Text("Capture Care Document", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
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
                .height(180.dp)
        )
        Spacer(Modifier.height(12.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(
                onClick = { if (rawText.isNotBlank()) confirmed = true }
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
    Column(modifier = Modifier.padding(16.dp)) {
        Text("EOB & Bill Reconciliation", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(8.dp))
        Text("Synthetic Demo: Laboratory services (CPT 80053) billed $340.00 vs EOB patient responsibility $0.00 -> $340.00 difference.")
    }
}
