import { Bando } from '@/data/demo-bandi';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown, FadeOutUp } from 'react-native-reanimated';
import { ArchiveBandoRow } from './ArchiveBandoRow';
import { FilterChip } from './FilterChip';
import {
  ArchiveTab,
  CONFINDUSTRIA_BLUE,
  ELECTRIC,
  ICE_BLUE,
  ICE_MID,
  LIGHT_BLUE,
  MID_BLUE,
  MatchFilter,
  SortMode,
  TEXT_BLUE,
  getMatchScore,
  getMatchSortScore,
  matchesSearch,
} from './bandi-utils';

export function SeenArchive({
  bandi,
  unseen,
  savedIds,
  onOpenBando,
  onToggleSaved,
  onSimulate,
}: {
  bandi: Bando[];
  unseen: Bando[];
  savedIds: Set<number>;
  onOpenBando: (bando: Bando) => void;
  onToggleSaved: (bandoId: number) => void;
  onSimulate: () => void;
}) {
  const [tab, setTab] = useState<ArchiveTab>('active');
  const [query, setQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [matchFilter, setMatchFilter] = useState<MatchFilter>('all');
  const [sort, setSort] = useState<SortMode>('relevance');
  const [savedOnly, setSavedOnly] = useState(false);

  const archiveItems = useMemo(() => {
    const unseenIds = new Set(unseen.map((bando) => bando.id));

    let items = bandi.filter((bando) => {
      if (tab === 'expired') {
        return bando.status === 'expired';
      }

      return bando.status === 'active' && !unseenIds.has(bando.id);
    });

    items = items.filter((bando) => matchesSearch(bando, query));

    if (savedOnly) {
      items = items.filter((bando) => savedIds.has(bando.id));
    }

    items = items.filter((bando) => {
      const score = getMatchScore(bando);

      if (matchFilter === 'high') return score !== null && score >= 90;
      if (matchFilter === 'medium') return score !== null && score >= 80 && score < 90;
      if (matchFilter === 'possible') return score === null || score < 80;

      return true;
    });

    if (sort === 'relevance') {
      return [...items].sort(
        (a, b) => getMatchSortScore(b) - getMatchSortScore(a),
      );
    }

    if (sort === 'relevanceAsc') {
      return [...items].sort(
        (a, b) => getMatchSortScore(a) - getMatchSortScore(b),
      );
    }

    if (sort === 'deadline') {
      return [...items].sort((a, b) =>
        a.deadlineValue.localeCompare(b.deadlineValue),
      );
    }

    return [...items].sort((a, b) => b.id - a.id);
  }, [
    bandi,
    matchFilter,
    query,
    savedIds,
    savedOnly,
    sort,
    tab,
    unseen,
  ]);

  const activeFilterCount =
    Number(matchFilter !== 'all') +
    Number(sort !== 'relevance') +
    Number(savedOnly);

  const archiveSubtitle =
    tab === 'active'
      ? 'Le hai già viste, ma sono ancora disponibili.'
      : 'Lo storico delle opportunità che non sono più attive.';

  const archiveMeaning =
    tab === 'active'
      ? 'GIÀ VISTE · ANCORA ATTIVE'
      : 'GIÀ VISTE · SCADUTE';

  function resetFilters() {
    setMatchFilter('all');
    setSort('relevance');
    setSavedOnly(false);
  }

  return (
    <View style={styles.sheet}>
      <View style={styles.handle} />

      <View style={styles.topRow}>
        <View style={styles.headingCopy}>
          <Text style={styles.eyebrow}>OPPORTUNITÀ GIÀ VISTE</Text>

          <Text style={styles.title}>
            {tab === 'active' ? 'Ancora attive' : 'Scadute'}
          </Text>

          <Text style={styles.subtitle}>{archiveSubtitle}</Text>
        </View>

        <View style={styles.tabControl}>
          <Pressable
            onPress={() => setTab('active')}
            style={[
              styles.tabButton,
              tab === 'active' && styles.tabButtonActive,
            ]}
          >
            <Text
              style={[
                styles.tabText,
                tab === 'active' && styles.tabTextActive,
              ]}
            >
              Attive
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setTab('expired')}
            style={[
              styles.tabButton,
              tab === 'expired' && styles.tabButtonActive,
            ]}
          >
            <Text
              style={[
                styles.tabText,
                tab === 'expired' && styles.tabTextActive,
              ]}
            >
              Scadute
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.meaningRow}>
        <View style={styles.meaningIcon}>
          <SymbolView
            name={{
              ios: 'checkmark',
              android: 'check',
              web: 'check',
            }}
            tintColor={ELECTRIC}
            size={10}
          />
        </View>

        <Text style={styles.meaningText}>{archiveMeaning}</Text>
      </View>

      <LinearGradient
        colors={['#F8FCFF', ICE_BLUE, LIGHT_BLUE]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.searchBar}
      >
        <View style={styles.searchIconCircle}>
          <SymbolView
            name={{
              ios: 'magnifyingglass',
              android: 'search',
              web: 'search',
            }}
            tintColor={CONFINDUSTRIA_BLUE}
            size={15}
          />
        </View>

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={
            tab === 'active'
              ? 'Cerca tra le opportunità già viste...'
              : 'Cerca nello storico scaduto...'
          }
          placeholderTextColor="#6682A6"
          selectionColor={ELECTRIC}
          returnKeyType="search"
          autoCorrect={false}
          clearButtonMode="while-editing"
          style={styles.searchInput}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Filtri"
          onPress={() => setFiltersOpen((current) => !current)}
          style={({ pressed }) => [
            styles.filterButton,
            (filtersOpen || activeFilterCount > 0) &&
              styles.filterButtonActive,
            pressed && styles.filterButtonPressed,
          ]}
        >
          <SymbolView
            name={{
              ios: 'line.3.horizontal.decrease',
              android: 'tune',
              web: 'tune',
            }}
            tintColor={
              filtersOpen || activeFilterCount > 0
                ? '#FFFFFF'
                : CONFINDUSTRIA_BLUE
            }
            size={14}
          />

          <Text
            style={[
              styles.filterButtonText,
              (filtersOpen || activeFilterCount > 0) &&
                styles.filterButtonTextActive,
            ]}
          >
            Filtri
          </Text>

          {activeFilterCount > 0 ? (
            <View style={styles.filterCount}>
              <Text style={styles.filterCountText}>
                {activeFilterCount}
              </Text>
            </View>
          ) : null}
        </Pressable>
      </LinearGradient>

      {filtersOpen ? (
        <Animated.View
          entering={FadeInDown.duration(220)}
          exiting={FadeOutUp.duration(160)}
          style={styles.filtersPanel}
        >
          <Text style={styles.filterLabel}>
            AFFINITÀ CON L&apos;AZIENDA
          </Text>

          <View style={styles.filterChips}>
            <FilterChip
              label="Tutti"
              selected={matchFilter === 'all'}
              onPress={() => setMatchFilter('all')}
            />

            <FilterChip
              label="Molto adatti"
              selected={matchFilter === 'high'}
              onPress={() => setMatchFilter('high')}
            />

            <FilterChip
              label="Adatti"
              selected={matchFilter === 'medium'}
              onPress={() => setMatchFilter('medium')}
            />

            <FilterChip
              label="Da valutare"
              selected={matchFilter === 'possible'}
              onPress={() => setMatchFilter('possible')}
            />
          </View>

          <View style={styles.filterDivider} />

          <Text style={styles.filterLabel}>ORDINA</Text>

          <View style={styles.filterChips}>
            <FilterChip
              label="Più adatti"
              selected={sort === 'relevance'}
              onPress={() => setSort('relevance')}
            />

            <FilterChip
              label="Meno adatti"
              selected={sort === 'relevanceAsc'}
              onPress={() => setSort('relevanceAsc')}
            />

            <FilterChip
              label="Scadenza"
              selected={sort === 'deadline'}
              onPress={() => setSort('deadline')}
            />

            <FilterChip
              label="Più recenti"
              selected={sort === 'newest'}
              onPress={() => setSort('newest')}
            />
          </View>

          <View style={styles.filterDivider} />

          <Pressable
            onPress={() => setSavedOnly((current) => !current)}
            style={[
              styles.savedFilterRow,
              savedOnly && styles.savedFilterRowActive,
            ]}
          >
            <SymbolView
              name={{
                ios: savedOnly ? 'bookmark.fill' : 'bookmark',
                android: 'bookmark',
                web: 'bookmark',
              }}
              tintColor={savedOnly ? '#FFFFFF' : ELECTRIC}
              size={14}
            />

            <Text
              style={[
                styles.savedFilterText,
                savedOnly && styles.savedFilterTextActive,
              ]}
            >
              Solo salvati
            </Text>
          </Pressable>

          <View style={styles.filterActions}>
            <Pressable
              onPress={resetFilters}
              style={styles.resetButton}
            >
              <Text style={styles.resetButtonText}>Azzera</Text>
            </Pressable>

            <Pressable
              onPress={() => setFiltersOpen(false)}
              style={styles.applyButton}
            >
              <Text style={styles.applyButtonText}>
                Mostra {archiveItems.length}
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      ) : null}

      <View style={styles.resultsRow}>
        <Text style={styles.resultsText}>
          {archiveItems.length === 1
            ? '1 opportunità già vista'
            : `${archiveItems.length} opportunità già viste`}
        </Text>

        {activeFilterCount > 0 ? (
          <Pressable onPress={resetFilters}>
            <Text style={styles.clearFiltersText}>
              Azzera filtri
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.list}>
        {archiveItems.map((bando) => (
          <ArchiveBandoRow
            key={bando.id}
            bando={bando}
            saved={savedIds.has(bando.id)}
            onOpen={onOpenBando}
            onToggleSaved={onToggleSaved}
          />
        ))}
      </View>

      {archiveItems.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}>
            <SymbolView
              name={{
                ios: 'magnifyingglass',
                android: 'search',
                web: 'search',
              }}
              tintColor={ELECTRIC}
              size={19}
            />
          </View>

          <Text style={styles.emptyTitle}>
            Nessuna opportunità trovata
          </Text>

          <Text style={styles.emptyText}>
            Prova a cambiare ricerca o filtri.
          </Text>
        </View>
      ) : null}

      <View style={styles.demoFooter}>
        <View style={styles.demoFooterBody}>
          <Text style={styles.demoFooterTitle}>
            Modalità demo
          </Text>

          <Text style={styles.demoFooterSubtitle}>
            Simula un nuovo bando mentre sei nell&apos;app.
          </Text>
        </View>

        <Pressable
          onPress={onSimulate}
          style={({ pressed }) => [
            styles.demoButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.demoButtonText}>+ Nuovo</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  applyButton: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: ELECTRIC,
  },

  applyButtonText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },

  clearFiltersText: {
    color: ELECTRIC,
    fontSize: 7.8,
    fontWeight: '900',
  },

  demoButton: {
    minHeight: 33,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 11,
    borderRadius: 10,
    backgroundColor: '#E5F0FF',
    borderWidth: 1,
    borderColor: '#C9DDF9',
  },

  demoButtonText: {
    color: ELECTRIC,
    fontSize: 8,
    fontWeight: '900',
  },

  demoFooter: {
    minHeight: 55,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: '#F5F8FC',
    borderWidth: 1,
    borderColor: '#D9E3EF',
  },

  demoFooterBody: {
    flex: 1,
  },

  demoFooterSubtitle: {
    marginTop: 2,
    color: '#8495AA',
    fontSize: 7.2,
  },

  demoFooterTitle: {
    color: '#55708F',
    fontSize: 8.3,
    fontWeight: '900',
  },

  emptyIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 9,
    borderRadius: 14,
    backgroundColor: '#E5F0FF',
  },

  emptyState: {
    minHeight: 160,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
  },

  emptyText: {
    marginTop: 4,
    color: '#798DA7',
    fontSize: 8.2,
  },

  emptyTitle: {
    color: CONFINDUSTRIA_BLUE,
    fontSize: 11.5,
    fontWeight: '900',
  },

  eyebrow: {
    color: MID_BLUE,
    fontSize: 6.5,
    fontWeight: '900',
    letterSpacing: 1,
  },

  filterActions: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 15,
  },

  filterButton: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.68)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
  },

  filterButtonActive: {
    backgroundColor: ELECTRIC,
    borderColor: '#4492FA',
  },

  filterButtonPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.97 }],
  },

  filterButtonText: {
    color: CONFINDUSTRIA_BLUE,
    fontSize: 8.2,
    fontWeight: '900',
  },

  filterButtonTextActive: {
    color: '#FFFFFF',
  },

  filterChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },

  filterCount: {
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
  },

  filterCountText: {
    color: ELECTRIC,
    fontSize: 7.2,
    fontWeight: '900',
  },

  filterDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 13,
    backgroundColor: '#D6E2F1',
  },

  filterLabel: {
    marginBottom: 8,
    color: '#657FA3',
    fontSize: 6.8,
    fontWeight: '900',
    letterSpacing: 0.9,
  },

  filtersPanel: {
    marginTop: 10,
    padding: 13,
    borderRadius: 18,
    backgroundColor: '#F7FAFF',
    borderWidth: 1,
    borderColor: '#D5E2F2',
  },

  handle: {
    width: 34,
    height: 3,
    alignSelf: 'center',
    marginBottom: 13,
    borderRadius: 3,
    backgroundColor: '#BDD0E6',
  },

  headingCopy: {
    flex: 1,
    minWidth: 0,
  },

  list: {
    gap: 8,
  },

  meaningIcon: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#E8F2FF',
  },

  meaningRow: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: '#F2F7FD',
    borderWidth: 1,
    borderColor: '#DDE8F5',
  },

  meaningText: {
    color: '#607D9F',
    fontSize: 6.7,
    fontWeight: '900',
    letterSpacing: 0.7,
  },

  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.98 }],
  },

  resetButton: {
    minWidth: 82,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: '#E9F0F8',
  },

  resetButtonText: {
    color: '#617895',
    fontSize: 9,
    fontWeight: '900',
  },

  resultsRow: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 3,
  },

  resultsText: {
    color: '#6C83A0',
    fontSize: 8.2,
    fontWeight: '800',
  },

  savedFilterRow: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    alignSelf: 'flex-start',
    paddingHorizontal: 11,
    borderRadius: 11,
    backgroundColor: '#EDF5FF',
    borderWidth: 1,
    borderColor: '#D5E6FA',
  },

  savedFilterRowActive: {
    backgroundColor: ELECTRIC,
    borderColor: ELECTRIC,
  },

  savedFilterText: {
    color: '#496B98',
    fontSize: 8.4,
    fontWeight: '900',
  },

  savedFilterTextActive: {
    color: '#FFFFFF',
  },

  searchBar: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
    shadowColor: LIGHT_BLUE,
    shadowOpacity: 0.22,
    shadowRadius: 14,
    shadowOffset: {
      width: 0,
      height: 5,
    },
  },

  searchIconCircle: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.74)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
  },

  searchInput: {
    flex: 1,
    minWidth: 0,
    height: 50,
    marginLeft: 8,
    paddingVertical: 0,
    color: TEXT_BLUE,
    fontSize: 10,
    fontWeight: '700',
  },

  sheet: {
    marginTop: 14,
    paddingHorizontal: 18,
    paddingTop: 11,
    paddingBottom: 18,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    backgroundColor: 'rgba(251,251,253,0.84)',
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.92)',
    shadowColor: '#6D8EB8',
    shadowOpacity: 0.11,
    shadowRadius: 16,
    shadowOffset: {
      width: 0,
      height: -3,
    },
  },

  subtitle: {
    maxWidth: 250,
    marginTop: 5,
    color: '#7389A5',
    fontSize: 7.6,
    lineHeight: 10.8,
    fontWeight: '600',
  },

  tabButton: {
    minHeight: 30,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: 9,
  },

  tabButtonActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: MID_BLUE,
    shadowOpacity: 0.11,
    shadowRadius: 5,
    shadowOffset: {
      width: 0,
      height: 2,
    },
  },

  tabControl: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 12,
    backgroundColor: ICE_MID,
    borderWidth: 1,
    borderColor: '#C9D8EB',
  },

  tabText: {
    color: '#7187A3',
    fontSize: 7.6,
    fontWeight: '800',
  },

  tabTextActive: {
    color: CONFINDUSTRIA_BLUE,
    fontWeight: '900',
  },

  title: {
    marginTop: 3,
    color: CONFINDUSTRIA_BLUE,
    fontSize: 19,
    lineHeight: 22,
    fontWeight: '900',
    letterSpacing: -0.4,
  },

  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
});