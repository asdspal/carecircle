package com.carecircle.app.store

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase

@Entity(tableName = "records")
data class RecordEntity(
    @PrimaryKey val id: String,
    val circleId: String?,
    val docType: String,
    val title: String,
    val summary: String,
    val readingLevel: String,
    val inferenceSource: String,
    val cloudConsentLogId: String?,
    val syncState: String,
    val createdAt: String,
    val updatedAt: String
)

@Entity(tableName = "search_index")
data class SearchTokenEntity(
    @PrimaryKey val token: String,
    val recordIdsCsv: String
)

@Dao
interface RecordDao {
    @Query("SELECT * FROM records ORDER BY updatedAt DESC")
    suspend fun listAll(): List<RecordEntity>

    @Query("SELECT * FROM records WHERE id = :id LIMIT 1")
    suspend fun getById(id: String): RecordEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(record: RecordEntity)

    @Query("DELETE FROM records")
    suspend fun purgeAll()

    @Query("SELECT * FROM search_index WHERE token = :token LIMIT 1")
    suspend fun findToken(token: String): SearchTokenEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertToken(entry: SearchTokenEntity)
}

@Database(entities = [RecordEntity::class, SearchTokenEntity::class], version = 1, exportSchema = false)
abstract class CareDatabase : RoomDatabase() {
    abstract fun recordDao(): RecordDao

    companion object {
        @Volatile
        private var instance: CareDatabase? = null

        fun getInstance(context: Context): CareDatabase =
            instance ?: synchronized(this) {
                instance ?: Room.databaseBuilder(
                    context.applicationContext,
                    CareDatabase::class.java,
                    "carecircle-local.db"
                ).build().also { instance = it }
            }
    }
}
