package com.arvlflix.tv.ui

import androidx.activity.ComponentActivity
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.Key
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.arvlflix.tv.data.LocalLibraryStore
import com.arvlflix.tv.data.TvCatalogApi
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class TvNavigationTest {
    @get:Rule
    val composeRule = createAndroidComposeRule<ComponentActivity>()

    @Test
    fun dpadMovesFocusAndSelectsTheFocusedCatalog() {
        var selected: CatalogKind? = null
        composeRule.setContent { HomeScreen(onOpen = { selected = it }, onSearch = {}) }

        composeRule.onNodeWithTag("home-movies").performSemanticsAction { requestFocus() }
        composeRule.onNodeWithTag("home-movies").assertIsFocused()
        composeRule.onNodeWithTag("home-movies").performKeyInput {
            pressKey(Key.DirectionRight)
        }
        composeRule.onNodeWithTag("home-series").assertIsFocused()
        composeRule.onNodeWithTag("home-series").performKeyInput { pressKey(Key.Enter) }

        composeRule.runOnIdle { assertEquals(CatalogKind.SERIES, selected) }
    }

    @Test
    fun backFromCatalogReturnsToHome() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        composeRule.setContent {
            ArvlFlixApp(
                api = TestCatalogApi(),
                library = LocalLibraryStore(context),
            )
        }

        composeRule.onNodeWithTag("home-movies").performSemanticsAction { requestFocus() }
        composeRule.onNodeWithTag("home-movies").performKeyInput { pressKey(Key.Enter) }
        composeRule.onNodeWithText("Movies").assertIsDisplayed()
        composeRule.activity.onBackPressedDispatcher.onBackPressed()
        composeRule.onNodeWithText("ArvlFlix").assertIsDisplayed()
    }

    @Test
    fun loadingEmptyAndErrorStatesAreVisibleAndRecoverable() {
        composeRule.setContent {
            CatalogScreen("Movies", CatalogLoadState.Loading, onRetry = {})
        }
        composeRule.onNodeWithText("Loading…").assertIsDisplayed()

        composeRule.setContent {
            CatalogScreen("Movies", CatalogLoadState.Empty, onRetry = {})
        }
        composeRule.onNodeWithText("No titles found").assertIsDisplayed()

        var retried = false
        composeRule.setContent {
            CatalogScreen(
                "Movies",
                CatalogLoadState.Error("Network unavailable"),
                onRetry = { retried = true },
            )
        }
        composeRule.onNodeWithText("Network unavailable").assertIsDisplayed()
        composeRule.onNodeWithText("Retry").performKeyInput { pressKey(Key.Enter) }
        composeRule.runOnIdle { assertEquals(true, retried) }
    }

    @Test
    fun savedTitlesPersistAcrossStoreInstances() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        context.getSharedPreferences("tv-library-test", 0).edit().clear().commit()
        val firstStore = LocalLibraryStore(context, "tv-library-test")
        firstStore.save("movie:42", "Film")
        firstStore.saveProgress("movie:42", 45_000, 120_000)

        val reopenedStore = LocalLibraryStore(context, "tv-library-test")
        assertEquals(true, reopenedStore.isSaved("movie:42"))
        assertEquals("Film", reopenedStore.savedTitle("movie:42"))
        assertEquals(45_000L, reopenedStore.getProgress("movie:42")?.positionMs)
    }
}

private class TestCatalogApi : TvCatalogApi {
    override suspend fun getMovies(query: String?, page: Int) = emptyList<com.arvlflix.tv.data.Movie>()
}
