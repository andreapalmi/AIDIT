import { Bando } from '@/data/demo-bandi';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { NewHomeBandoCard } from './NewHomeBandoCard';
import { NoNewBandiCard } from './NoNewBandiCard';
import {
  CONFINDUSTRIA_BLUE,
  ELECTRIC,
  MID_BLUE,
} from './bandi-utils';

export function NewOpportunities({
  width,
  unseen,
  savedIds,
  onOpenBando,
  onToggleSaved,
  onOpenReview,
}: {
  width: number;
  unseen: Bando[];
  savedIds: Set<number>;
  onOpenBando: (bando: Bando) => void;
  onToggleSaved: (bandoId: number) => void;
  onOpenReview: () => void;
}) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (index >= unseen.length) {
      setIndex(Math.max(0, unseen.length - 1));
    }
  }, [index, unseen.length]);

  const cardWidth = Math.max(width - 76, 278);
  const snap = cardWidth + 12;
  const hasNew = unseen.length > 0;

  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <View style={styles.headingCopy}>
          <View style={styles.eyebrowRow}>
            <View style={styles.eyebrowLine} />
            <Text style={styles.eyebrow}>NUOVE OPPORTUNITÀ</Text>
          </View>

          <Text style={styles.title}>
            {hasNew
              ? unseen.length === 1
                ? '1 opportunità da vedere'
                : `${unseen.length} opportunità da vedere`
              : 'Niente di nuovo, per ora'}
          </Text>

          <Text style={styles.subtitle}>
            {hasNew
              ? 'Qui restano solo i bandi che non hai ancora visto.'
              : 'Quando AIDIT trova un nuovo bando adatto alla tua azienda, comparirà qui.'}
          </Text>
        </View>

        {hasNew ? (
          <Pressable
            onPress={onOpenReview}
            style={({ pressed }) => [
              styles.reviewButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.reviewButtonText}>Apri review</Text>

            <SymbolView
              name={{
                ios: 'arrow.up.right',
                android: 'north_east',
                web: 'north_east',
              }}
              tintColor={ELECTRIC}
              size={11}
            />
          </Pressable>
        ) : null}
      </View>

      {hasNew ? (
        <>
          <FlatList
            data={unseen}
            horizontal
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={snap}
            snapToAlignment="start"
            disableIntervalMomentum
            keyExtractor={(item) => String(item.id)}
            style={styles.carousel}
            contentContainerStyle={styles.carouselContent}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            onMomentumScrollEnd={(event) => {
              const nextIndex = Math.round(
                event.nativeEvent.contentOffset.x / snap,
              );

              setIndex(
                Math.max(0, Math.min(nextIndex, unseen.length - 1)),
              );
            }}
            renderItem={({ item }) => (
              <View style={{ width: cardWidth }}>
                <NewHomeBandoCard
                  bando={item}
                  saved={savedIds.has(item.id)}
                  onOpen={onOpenBando}
                  onToggleSaved={onToggleSaved}
                />
              </View>
            )}
          />

          <View style={styles.carouselFooter}>
            <Text style={styles.counter}>
              {Math.min(index + 1, unseen.length)} / {unseen.length}
            </Text>

            <View style={styles.dots}>
              {unseen.slice(0, 6).map((bando, dotIndex) => (
                <View
                  key={bando.id}
                  style={[
                    styles.dot,
                    dotIndex === index && styles.dotActive,
                  ]}
                />
              ))}
            </View>

            <View style={styles.previewLabel}>
              <Text style={styles.previewText}>ANTEPRIMA</Text>

              <SymbolView
                name={{
                  ios: 'arrow.right',
                  android: 'arrow_forward',
                  web: 'arrow_forward',
                }}
                tintColor={MID_BLUE}
                size={10}
              />
            </View>
          </View>
        </>
      ) : (
        <NoNewBandiCard />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  carousel: {
    marginHorizontal: -18,
  },

  carouselContent: {
    paddingHorizontal: 18,
    paddingRight: 44,
  },

  carouselFooter: {
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 3,
  },

  counter: {
    color: '#7187A6',
    fontSize: 7.6,
    fontWeight: '900',
  },

  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#B8CAE1',
  },

  dotActive: {
    width: 15,
    backgroundColor: ELECTRIC,
  },

  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  eyebrow: {
    color: ELECTRIC,
    fontSize: 6.8,
    lineHeight: 9,
    fontWeight: '900',
    letterSpacing: 1.05,
  },

  eyebrowLine: {
    width: 15,
    height: 2,
    borderRadius: 2,
    backgroundColor: ELECTRIC,
  },

  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  heading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },

  headingCopy: {
    flex: 1,
    minWidth: 0,
  },

  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.98 }],
  },

  previewLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  previewText: {
    color: MID_BLUE,
    fontSize: 6.2,
    fontWeight: '900',
    letterSpacing: 0.8,
  },

  reviewButton: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 11,
    backgroundColor: 'rgba(251,251,253,0.74)',
    borderWidth: 1,
    borderColor: '#D2E0F1',
  },

  reviewButtonText: {
    color: ELECTRIC,
    fontSize: 7.8,
    fontWeight: '900',
  },

  section: {
    minHeight: 278,
    paddingHorizontal: 18,
  },

  separator: {
    width: 12,
  },

  subtitle: {
    maxWidth: 285,
    marginTop: 5,
    color: '#738AA8',
    fontSize: 7.7,
    lineHeight: 11,
    fontWeight: '600',
  },

  title: {
    marginTop: 4,
    color: CONFINDUSTRIA_BLUE,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '900',
    letterSpacing: -0.55,
  },
});