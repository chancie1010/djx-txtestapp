<template>
  <view class="page">
    <view class="header">
      <text class="title">表情图库</text>
      <text class="sub">数据库：{{ total }} 条</text>
    </view>

    <view v-if="loading" class="tip">加载中…</view>
    <view v-else-if="list.length === 0" class="tip">暂无数据</view>

    <scroll-view v-else scroll-y class="scroll" @scrolltolower="loadMore">
      <view class="grid">
        <view
          v-for="(it, idx) in list"
          :key="it.code + '_' + idx"
          class="cell"
          @click="preview(it)"
        >
          <image class="img" :src="it.thumbPath" mode="aspectFit" />
          <text class="code">{{ it.code }}</text>
        </view>
      </view>

      <view class="footer">
        <text v-if="hasMore" class="more">上拉加载更多…</text>
        <text v-else class="more">没有更多了</text>
      </view>
    </scroll-view>
  </view>
</template>

<script>
const db = require("../../common/db.js");

export default {
  data() {
    return {
      loading: true,
      total: 0,
      list: [],
      pageSize: 80,
      offset: 0,
      hasMore: true,
      busy: false
    };
  },

  async onLoad() {
    // #ifdef APP-PLUS
    await this.refresh();
    // #endif

    // #ifndef APP-PLUS
    this.loading = false;
    uni.showToast({ title: "请在App真机运行", icon: "none" });
    // #endif
  },

  methods: {
    async refresh() {
      this.loading = true;
      this.offset = 0;
      this.list = [];
      this.hasMore = true;
      this.busy = false;

      try {
        await db.initSchema();
        this.total = await db.countEmojis();
        await this.loadMore();
      } catch (e) {
        console.error("[ui] refresh failed:", e);
        uni.showModal({
          title: "错误",
          content: "读取数据库失败：\n" + (e && e.message ? e.message : String(e)),
          showCancel: false
        });
        this.hasMore = false;
      } finally {
        this.loading = false;
      }
    },

    async loadMore() {
      if (!this.hasMore || this.busy) return;
      this.busy = true;

      try {
        const rows = await db.queryPage(this.offset, this.pageSize);
        if (!rows || rows.length === 0) {
          this.hasMore = false;
          return;
        }

        this.list = this.list.concat(rows);
        this.offset += rows.length;

        if (rows.length < this.pageSize) {
          this.hasMore = false;
        }
      } catch (e) {
        console.error("[ui] loadMore failed:", e);
        this.hasMore = false;
        uni.showToast({ title: "加载失败", icon: "none" });
      } finally {
        this.busy = false;
      }
    },

    preview(it) {
      if (!it || !it.originalPath) return;
      uni.previewImage({
        current: it.originalPath,
        urls: [it.originalPath]
      });
    }
  }
};
</script>

<style>
.page {
  padding: 16rpx;
}
.header {
  padding: 12rpx 8rpx;
}
.title {
  font-size: 36rpx;
  font-weight: 600;
}
.sub {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  opacity: 0.7;
}
.tip {
  padding: 40rpx 0;
  text-align: center;
  opacity: 0.7;
}
.scroll {
  height: calc(100vh - 140rpx);
}
.grid {
  display: flex;
  flex-wrap: wrap;
}
.cell {
  width: 25%;
  padding: 10rpx;
  box-sizing: border-box;
}
.img {
  width: 100%;
  height: 120rpx;
  background: #f6f6f6;
  border-radius: 12rpx;
}
.code {
  display: block;
  margin-top: 6rpx;
  font-size: 18rpx;
  text-align: center;
  opacity: 0.7;
}
.footer {
  padding: 20rpx 0 40rpx;
  text-align: center;
}
.more {
  font-size: 22rpx;
  opacity: 0.6;
}
</style>
