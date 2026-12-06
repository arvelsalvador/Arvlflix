import { pullFixtures } from './fixtures.js';
import { probeAll } from './health.js';
import { matchAll, matchProvider } from './matcher.js';
import { pullOnDemandCatalogue } from './ondemand.js';
import { pullCatalogue } from './ppv.js';
import { sportsStore } from './store.js';

export function startSportsScheduler(): () => void {
  let runningFixtures = false;
  let runningCatalogue = false;
  let runningOnDemandCatalogue = false;
  let runningMatch = false;
  let runningHealth = false;

  const runFixtures = async () => {
    if (runningFixtures) return;
    runningFixtures = true;
    try {
      await pullFixtures();
    } catch (err) {
      console.error('[sports:fixtures] error:', err);
    } finally {
      runningFixtures = false;
    }
  };

  const runCatalogue = async () => {
    if (runningCatalogue) return;
    runningCatalogue = true;
    try {
      await pullCatalogue();
    } catch (err) {
      console.error('[sports:catalogue] error:', err);
    } finally {
      runningCatalogue = false;
    }
  };

  const runOnDemandCatalogue = async () => {
    if (runningOnDemandCatalogue) return;
    runningOnDemandCatalogue = true;
    try {
      await pullOnDemandCatalogue();
      await matchProvider('damitv');
    } catch (err) {
      console.error('[sports:damitv] catalogue error:', err);
    } finally {
      runningOnDemandCatalogue = false;
    }
  };

  const runMatch = async () => {
    if (runningMatch) return;
    runningMatch = true;
    try {
      await matchAll();
    } catch (err) {
      console.error('[sports:match] error:', err);
    } finally {
      runningMatch = false;
    }
  };

  const runHealth = async () => {
    if (runningHealth) return;
    runningHealth = true;
    try {
      await probeAll();
    } catch (err) {
      console.error('[sports:health] error:', err);
    } finally {
      runningHealth = false;
    }
  };

  // Boot run: pull fixtures + catalogue, warm up matches, and probe health
  void (async () => {
    await runFixtures();
    await Promise.all([runCatalogue(), runOnDemandCatalogue()]);
    await runMatch();
    await runHealth();
  })();

  const fixturesTimer = setInterval(() => void runFixtures(), 5 * 60 * 1000);
  const catalogueTimer = setInterval(() => void runCatalogue(), 5 * 60 * 1000);
  const onDemandCatalogueTimer = setInterval(
    () => void runOnDemandCatalogue(),
    60 * 1000
  );
  const matchTimer = setInterval(() => void runMatch(), 5 * 60 * 1000);
  const healthTimer = setInterval(() => void runHealth(), 3 * 60 * 1000);

  return () => {
    clearInterval(fixturesTimer);
    clearInterval(catalogueTimer);
    clearInterval(onDemandCatalogueTimer);
    clearInterval(matchTimer);
    clearInterval(healthTimer);
    sportsStore.saveNow();
  };
}
