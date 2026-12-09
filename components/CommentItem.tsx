import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import type { Comment } from '../services/types';
import { formatTime } from '../utils/format';
import { proxyImageUrl } from '../utils/imageUrl';
import { useTheme } from '../utils/theme';

interface Props { item: Comment; isReply?: boolean; }

export function CommentItem({ item, isReply = false }: Props) {
  const theme = useTheme();
  const replies = item.replies ?? [];
  const [expanded, setExpanded] = useState(false);

  const visibleReplies = expanded ? replies : replies.slice(0, 2);
  const hiddenCount = replies.length - 2;

  return (
    <View style={[styles.wrap, isReply && styles.replyWrap]}>
      <View style={styles.row}>
        <Image
          source={{ uri: proxyImageUrl(item.member.avatar) }}
          style={isReply ? styles.replyAvatar : styles.avatar}
          cachePolicy="memory-disk"
        />
        <View style={styles.content}>
          <Text style={[styles.username, { color: '#00AEEC' }]} numberOfLines={1}>
            {item.member.uname}
          </Text>
          <Text style={[styles.message, { color: theme.text }]}>
            {item.content.message}
          </Text>
          <View style={styles.footer}>
            <Text style={[styles.meta, { color: theme.textSub }]}>
              {formatTime(item.ctime)}
            </Text>
            {item.like > 0 && (
              <View style={styles.likeRow}>
                <Ionicons name="thumbs-up-outline" size={11} color={theme.textSub} />
                <Text style={[styles.meta, { color: theme.textSub }]}>{item.like}</Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* 子评论区 */}
      {!isReply && replies.length > 0 && (
        <View style={[styles.repliesBox, { backgroundColor: theme.inputBg }]}>
          {visibleReplies.map((r) => (
            <CommentItem key={String(r.rpid)} item={r} isReply />
          ))}
          {!expanded && hiddenCount > 0 && (
            <TouchableOpacity
              style={styles.expandBtn}
              onPress={() => setExpanded(true)}
              activeOpacity={0.7}
            >
              <Text style={styles.expandTxt}>
                展开{hiddenCount}条回复
              </Text>
              <Ionicons name="chevron-down" size={12} color="#00AEEC" />
            </TouchableOpacity>
          )}
          {expanded && hiddenCount > 0 && (
            <TouchableOpacity
              style={styles.expandBtn}
              onPress={() => setExpanded(false)}
              activeOpacity={0.7}
            >
              <Text style={styles.expandTxt}>收起回复</Text>
              <Ionicons name="chevron-up" size={12} color="#00AEEC" />
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#eee',
  },
  replyWrap: {
    paddingHorizontal: 0,
    paddingTop: 8,
    paddingBottom: 0,
    borderBottomWidth: 0,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  avatar: { width: 34, height: 34, borderRadius: 17, marginRight: 10, flexShrink: 0 },
  replyAvatar: { width: 24, height: 24, borderRadius: 12, marginRight: 8, flexShrink: 0 },
  content: { flex: 1, minWidth: 0 },
  username: { fontSize: 12, marginBottom: 3, fontWeight: '500' },
  message: { fontSize: 14, lineHeight: 20, flexShrink: 1 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 5, marginBottom: 4 },
  meta: { fontSize: 11 },
  likeRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  repliesBox: {
    marginLeft: 44,
    marginTop: 6,
    marginBottom: 8,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingTop: 2,
    paddingBottom: 4,
    overflow: 'hidden',
  },
  expandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 6,
  },
  expandTxt: { fontSize: 12, color: '#00AEEC' },
});
