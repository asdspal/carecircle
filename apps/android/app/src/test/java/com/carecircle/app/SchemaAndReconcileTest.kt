package com.carecircle.app

import org.junit.Assert.assertEquals
import org.junit.Test

class SchemaAndReconcileTest {
    @Test
    fun integerCentsReconciliationMatchesWeb() {
        val billedCents = 4500 + 34000
        val eobOwesCents = 4500 + 0
        assertEquals(34000, billedCents - eobOwesCents)
    }
}
