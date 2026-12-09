import React, { useLayoutEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useLiveDetail } from "../../hooks/useLiveDetail";
import { useLiveDanmaku } from "../../hooks/useLiveDanmaku";
import { LivePlayer } from "../../components/LivePlayer";
import DanmakuList from "../../components/DanmakuList";
import { formatCount } from "../../utils/format";
import { proxyImageUrl } from "../../utils/imageUrl";
import { useTheme } from "../../utils/theme";
import { useLiveStore } from "../../store/liveStore";

export default function LiveDetailScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const id = parseInt(roomId ?? "0", 10);

  // 进入详情页时立即清除小窗（useLayoutEffect 在绘制前同步执行）
  useLayoutEffect(() => {
    useLiveStore.getState().clearLive();
  }, []);

  const { room, anchor, stream, loading, error, changeQuality } =
    useLiveDetail(id);

  const isLive = room?.live_status === 1;
  const hlsUrl = stream?.hlsUrl ?? "";
  const flvUrl = stream?.flvUrl ?? "";
  const qualities = stream?.qualities ?? [];
  const currentQn = stream?.qn ?? 0;

  const setLive = useLiveStore((s) => s.setLive);
  const actualRoomId = room?.roomid ?? id;
  const { danmakus, giftCounts } = useLiveDanmaku(isLive ? actualRoomId : 0);

  // 小窗播放：把当前直播流交给全局 LiveMiniPlayer，再返回上一页
  const enterPip = () => {
    if (!isLive || !hlsUrl) return;
    setLive(id, room?.title ?? "", room?.keyframe ?? "", hlsUrl);
    router.back();
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: theme.card }]}
      edges={["top", "left", "right"]}
    >
      {/* ── Header：返回 + 主播信息 + 点赞/关注 + 小窗 ── */}
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={6}
        >
          <Ionicons name="chevron-back" size={26} color={theme.text} />
        </TouchableOpacity>

        <Image
          source={{ uri: proxyImageUrl(anchor?.face ?? "") }}
          style={styles.avatar}
          contentFit="cover"
          transition={150}
        />

        <View style={styles.nameCol}>
          <Text
            style={[styles.anchorName, { color: theme.text }]}
            numberOfLines={1}
          >
            {anchor?.uname ?? room?.title ?? "直播间"}
          </Text>
          <View style={styles.subRow}>
            {isLive && <View style={styles.liveDot} />}
            <Text
              style={[styles.subText, { color: theme.textSub }]}
              numberOfLines={1}
            >
              {isLive
                ? `直播中 · ${formatCount(room?.online ?? 0)}人气`
                : "未开播"}
            </Text>
          </View>
        </View>

        <TouchableOpacity style={styles.likeBtn} hitSlop={4} activeOpacity={0.7}>
          <Ionicons name="heart" size={22} color="#FF6699" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.followBtn} activeOpacity={0.85}>
          <Text style={styles.followText}>关注</Text>
        </TouchableOpacity>
        {isLive && !!hlsUrl && (
          <TouchableOpacity
            style={styles.pipBtn}
            onPress={enterPip}
            hitSlop={4}
            activeOpacity={0.7}
          >
            <Ionicons name="browsers-outline" size={22} color={theme.text} />
          </TouchableOpacity>
        )}
      </View>

      {/* ── 榜单筛选行 ── */}
      <View style={[styles.filterRow, { borderBottomColor: theme.border }]}>
        <View style={[styles.rankPill, styles.rankPillActive]}>
          <Text style={styles.rankPillActiveText}>热门榜</Text>
        </View>
        <View style={[styles.rankPill, { backgroundColor: theme.inputBg }]}>
          <Text style={[styles.rankPillText, { color: theme.textSub }]}>
            人气榜
          </Text>
        </View>
        <View style={{ flex: 1 }} />
        <TouchableOpacity
          style={styles.moreLive}
          onPress={() => router.back()}
          hitSlop={6}
          activeOpacity={0.7}
        >
          <Text style={[styles.moreLiveText, { color: theme.textSub }]}>
            更多直播
          </Text>
          <Ionicons name="chevron-forward" size={14} color={theme.textSub} />
        </TouchableOpacity>
      </View>

      {/* ── 播放器 ── */}
      <LivePlayer
        hlsUrl={hlsUrl}
        flvUrl={flvUrl}
        isLive={isLive}
        qualities={qualities}
        currentQn={currentQn}
        onQualityChange={changeQuality}
      />

      {/* ── 弹幕列表（填充剩余空间） ── */}
      {loading ? (
        <ActivityIndicator style={styles.loader} color="#00AEEC" />
      ) : error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : (
        <DanmakuList
          danmakus={danmakus}
          currentTime={999999}
          visible
          onToggle={() => {}}
          style={styles.danmakuFull}
          hideHeader
          isLive
          maxItems={500}
          giftCounts={giftCounts}
        />
      )}

      {/* ── 底部输入栏 ── */}
      <View
        style={[
          styles.inputBar,
          {
            borderTopColor: theme.border,
            paddingBottom: Math.max(insets.bottom, 8),
          },
        ]}
      >
        <TouchableOpacity
          style={[styles.inputBox, { backgroundColor: theme.inputBg }]}
          activeOpacity={0.7}
        >
          <Text style={[styles.inputPlaceholder, { color: theme.textSub }]}>
            弹幕支持下 ~
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.inputIcon} hitSlop={4}>
          <Ionicons name="happy-outline" size={26} color={theme.iconDefault} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.inputIcon} hitSlop={4}>
          <Ionicons name="rose" size={24} color="#FF6699" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.inputIcon} hitSlop={4}>
          <Ionicons name="gift" size={24} color="#FF6699" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { marginRight: 4 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginRight: 8,
    backgroundColor: "#eee",
  },
  nameCol: { flex: 1, justifyContent: "center" },
  anchorName: { fontSize: 15, fontWeight: "700" },
  subRow: { flexDirection: "row", alignItems: "center", marginTop: 2, gap: 4 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#FF6699" },
  subText: { fontSize: 11 },
  likeBtn: { paddingHorizontal: 6, paddingVertical: 4 },
  followBtn: {
    backgroundColor: "#FFB133",
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 14,
    marginLeft: 2,
  },
  followText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  pipBtn: { paddingHorizontal: 6, paddingVertical: 4, marginLeft: 4 },

  // 榜单筛选行
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rankPill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14 },
  rankPillActive: { backgroundColor: "#FFF0F5" },
  rankPillActiveText: { fontSize: 12, color: "#FF6699", fontWeight: "600" },
  rankPillText: { fontSize: 12, fontWeight: "500" },
  moreLive: { flexDirection: "row", alignItems: "center", gap: 2 },
  moreLiveText: { fontSize: 12 },

  loader: { marginVertical: 30 },
  errorText: { textAlign: "center", color: "#f00", padding: 20 },
  danmakuFull: { flex: 1 },

  // 底部输入栏
  inputBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingTop: 8,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  inputBox: {
    flex: 1,
    height: 38,
    borderRadius: 19,
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  inputPlaceholder: { fontSize: 13 },
  inputIcon: { padding: 2 },
});
