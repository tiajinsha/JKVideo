import React, { memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import type { DynamicItem } from '../services/types';
import { proxyImageUrl, coverImageUrl } from '../utils/imageUrl';
import { formatCount } from '../utils/format';
import { useTheme } from '../utils/theme';

const SCREEN_W = Dimensions.get('window').width;
const IMG_SIZE = (SCREEN_W - 48 - 8) / 3; // 图片三列间距

interface Props {
  item: DynamicItem;
}

export const DynamicCard = memo(function DynamicCard({ item }: Props) {
  const theme = useTheme();
  const router = useRouter();
  const author = item.modules.module_author;
  const dynModule = item.modules.module_dynamic;
  const stat = item.modules.module_stat;
  const major = dynModule?.major;
  const descText = dynModule?.desc?.text ?? '';

  const handlePress = () => {
    if (major?.type === 'MAJOR_TYPE_ARCHIVE' && major.archive?.bvid) {
      router.push(`/video/${major.archive.bvid}` as any);
    }
  };

  const handleAuthorPress = () => {
    router.push(`/creator/${author.mid}` as any);
  };

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: theme.card, borderBottomColor: theme.border }]}
      onPress={handlePress}
      activeOpacity={major?.type === 'MAJOR_TYPE_ARCHIVE' ? 0.85 : 1}
    >
      {/* 作者行 */}
      <TouchableOpacity style={styles.authorRow} onPress={handleAuthorPress} activeOpacity={0.7}>
        <Image
          source={{ uri: proxyImageUrl(author.face) }}
          style={styles.avatar}
          cachePolicy="memory-disk"
        />
        <View style={styles.authorInfo}>
          <Text style={[styles.authorName, { color: '#00AEEC' }]} numberOfLines={1}>
            {author.name}
          </Text>
          <Text style={[styles.pubTime, { color: theme.textSub }]}>{author.pub_time}</Text>
        </View>
      </TouchableOpacity>

      {/* 正文描述 */}
      {!!descText && (
        <Text style={[styles.desc, { color: theme.text }]} numberOfLines={3}>
          {descText}
        </Text>
      )}

      {/* 视频卡片 */}
      {major?.type === 'MAJOR_TYPE_ARCHIVE' && major.archive && (
        <VideoMajor archive={major.archive} theme={theme} />
      )}

      {/* 图片动态 */}
      {major?.type === 'MAJOR_TYPE_DRAW' && major.draw?.items && (
        <DrawMajor items={major.draw.items} />
      )}

      {/* opus 图文（新版文章） */}
      {major?.type === 'MAJOR_TYPE_OPUS' && major.opus && (
        <OpusMajor opus={major.opus} theme={theme} />
      )}

      {/* 转发来源 */}
      {item.type === 'DYNAMIC_TYPE_FORWARD' && item.orig && (
        <OrigCard orig={item.orig} theme={theme} router={router} />
      )}

      {/* 互动栏 */}
      <View style={styles.statRow}>
        <StatItem icon="chatbubble-outline" count={stat.comment.count} color={theme.textSub} />
        <StatItem icon="repeat-outline" count={stat.forward.count} color={theme.textSub} />
        <StatItem
          icon={stat.like.status ? 'thumbs-up' : 'thumbs-up-outline'}
          count={stat.like.count}
          color={stat.like.status ? '#00AEEC' : theme.textSub}
        />
      </View>
    </TouchableOpacity>
  );
});

function VideoMajor({ archive, theme }: { archive: NonNullable<import('../services/types').DynamicArchive>; theme: any }) {
  return (
    <View style={[styles.videoBg, { backgroundColor: theme.inputBg }]}>
      <Image
        source={{ uri: coverImageUrl(archive.cover, 'normal') }}
        style={styles.videoCover}
        contentFit="cover"
        transition={200}
        recyclingKey={archive.bvid}
      />
      <View style={styles.videoInfo}>
        <Text style={[styles.videoTitle, { color: theme.text }]} numberOfLines={2}>
          {archive.title}
        </Text>
        <View style={styles.videoMeta}>
          <Ionicons name="play-outline" size={12} color={theme.textSub} />
          <Text style={[styles.metaTxt, { color: theme.textSub }]}>{archive.stat.play}</Text>
          {!!archive.duration_text && (
            <Text style={[styles.metaTxt, { color: theme.textSub }]}>· {archive.duration_text}</Text>
          )}
        </View>
      </View>
    </View>
  );
}

function DrawMajor({ items }: { items: { src: string; width: number; height: number }[] }) {
  const count = Math.min(items.length, 9);
  const single = count === 1;
  return (
    <View style={[styles.drawGrid, single && styles.drawSingle]}>
      {items.slice(0, count).map((img, i) => (
        <Image
          key={i}
          source={{ uri: proxyImageUrl(img.src) }}
          style={single ? styles.drawImgSingle : styles.drawImg}
          contentFit="cover"
          transition={200}
        />
      ))}
    </View>
  );
}

function OpusMajor({ opus, theme }: { opus: NonNullable<import('../services/types').DynamicOpus>; theme: any }) {
  return (
    <View style={[styles.opusBox, { backgroundColor: theme.inputBg }]}>
      {!!opus.title && (
        <Text style={[styles.opusTitle, { color: theme.text }]} numberOfLines={1}>
          {opus.title}
        </Text>
      )}
      <Text style={[styles.opusSummary, { color: theme.textSub }]} numberOfLines={2}>
        {opus.summary.text}
      </Text>
    </View>
  );
}

function OrigCard({ orig, theme, router }: { orig: DynamicItem; theme: any; router: any }) {
  const author = orig.modules.module_author;
  const major = orig.modules.module_dynamic?.major;
  const desc = orig.modules.module_dynamic?.desc?.text ?? '';

  const handlePress = () => {
    if (major?.type === 'MAJOR_TYPE_ARCHIVE' && major.archive?.bvid) {
      router.push(`/video/${major.archive.bvid}` as any);
    }
  };

  return (
    <TouchableOpacity
      style={[styles.origBox, { backgroundColor: theme.inputBg, borderColor: theme.border }]}
      onPress={handlePress}
      activeOpacity={0.85}
    >
      <Text style={[styles.origAuthor, { color: '#00AEEC' }]} numberOfLines={1}>
        @{author.name}
      </Text>
      {!!desc && (
        <Text style={[styles.origDesc, { color: theme.textSub }]} numberOfLines={2}>{desc}</Text>
      )}
      {major?.type === 'MAJOR_TYPE_ARCHIVE' && major.archive && (
        <Text style={[styles.origTitle, { color: theme.text }]} numberOfLines={1}>
          《{major.archive.title}》
        </Text>
      )}
    </TouchableOpacity>
  );
}

function StatItem({ icon, count, color }: { icon: any; count: number; color: string }) {
  return (
    <View style={styles.statItem}>
      <Ionicons name={icon} size={15} color={color} />
      {count > 0 && (
        <Text style={[styles.statTxt, { color }]}>{formatCount(count)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  authorRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19 },
  authorInfo: { flex: 1 },
  authorName: { fontSize: 13, fontWeight: '600' },
  pubTime: { fontSize: 11, marginTop: 1 },
  desc: { fontSize: 14, lineHeight: 20, marginBottom: 8 },
  // 视频大卡
  videoBg: {
    flexDirection: 'row',
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 8,
    gap: 0,
  },
  videoCover: { width: 120, height: 75 },
  videoInfo: { flex: 1, padding: 8, justifyContent: 'space-between' },
  videoTitle: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  videoMeta: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  metaTxt: { fontSize: 11 },
  // 图片
  drawGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginBottom: 8 },
  drawSingle: {},
  drawImg: { width: IMG_SIZE, height: IMG_SIZE, borderRadius: 4 },
  drawImgSingle: { width: SCREEN_W - 28, height: (SCREEN_W - 28) * 0.56, borderRadius: 6, maxHeight: 220 },
  // opus 图文
  opusBox: { borderRadius: 8, padding: 10, marginBottom: 8 },
  opusTitle: { fontSize: 13, fontWeight: '600', marginBottom: 4 },
  opusSummary: { fontSize: 13, lineHeight: 18 },
  // 转发
  origBox: { borderRadius: 8, padding: 10, marginBottom: 8, borderWidth: StyleSheet.hairlineWidth },
  origAuthor: { fontSize: 12, marginBottom: 3 },
  origDesc: { fontSize: 13, lineHeight: 18 },
  origTitle: { fontSize: 13, fontWeight: '500', marginTop: 3 },
  // 互动栏
  statRow: { flexDirection: 'row', gap: 20, paddingVertical: 8, justifyContent: 'flex-end' },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statTxt: { fontSize: 12 },
});
