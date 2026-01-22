<template>
  <view class="page">
    <view class="top">
      <view class="hero">
        <view class="heroLeft">
          <image class="logo" src="/static/logo.png" mode="aspectFit"></image>
          <view class="heroText">
            <text class="heroMain">OpenMoji 图库</text>
            <text class="heroSub">数据库：{{ totalCount }} 条</text>
          </view>
        </view>

        <view class="heroRight">
          <button class="btnGhost" @click="logout">退出</button>
        </view>
      </view>
    </view>

    <scroll-view
      class="gridWrap"
      scroll-y
      :refresher-enabled="true"
      :refresher-triggered="refreshing"
      @refresherrefresh="onPullRefresh"
      @scrolltolower="onScrollToLower"
    >
      <view class="grid">
        <view
          class="cell"
          v-for="item in list"
          :key="item.id || item.code || item.displayName"
          @click="preview(item)"
          @longpress="onLongPress(item)"
        >
          <view class="card">
            <image class="img" :src="getThumb(item)" mode="aspectFill"></image>
          </view>

          <view class="nameBox">
            <text class="name">{{ getName(item) }}</text>
          </view>
        </view>
      </view>

      <view class="loading" v-if="loadingMore">
        <text>加载中...</text>
      </view>
      <view class="loading" v-else-if="noMore">
        <text>没有更多了</text>
      </view>

      <view
        class="loadBar"
        v-if="totalCount > 0"
        :class="{ disabled: loadingMore || noMore }"
        @click="onLoadBarClick"
      >
        <text class="loadBarText">
          已加载 {{ loadedCount }} / {{ totalCount }}
          <text v-if="!noMore && !loadingMore"> · 点击加载更多</text>
          <text v-else-if="loadingMore"> · 加载中…</text>
          <text v-else> · 已全部加载</text>
        </text>
      </view>

      <view style="height: 90px;"></view>
    </scroll-view>

    <view v-if="isAdmin" class="fab" @click="openAdminMenu">
      <text class="fabIcon">＋</text>
    </view>
  </view>
</template>

<script>
const auth = require("../../common/auth.js");
const db = require("../../common/db.js");

export default {
  data() {
    return {
      isAdmin: false,

      list: [],
      totalCount: 0,

      pageSize: 120,
      offset: 0,
      loadingMore: false,
      noMore: false,
      refreshing: false
    };
  },

  computed: {
    loadedCount() {
      return this.list.length || 0;
    }
  },

  async onShow() {
    if (!auth.requireLogin()) return;
    this.isAdmin = auth.isAdmin();

    try {
      await db.initSchema();
    } catch (e) {
      console.log("[gallery] initSchema error:", e);
    }

    if (!this.list.length) {
      await this.refreshAll();
    } else {
      await this.updateCount();
      this.noMore = this.list.length >= this.totalCount && this.totalCount > 0;
    }
  },

  methods: {
    async refreshAll() {
      this.offset = 0;
      this.noMore = false;
      this.list = [];
      await this.updateCount();
      await this.loadMore();
    },

    async updateCount() {
      try {
        await db.openDB();
        this.totalCount = await db.countEmojis();
      } catch (e) {
        console.log("[gallery] count error:", e);
        this.totalCount = 0;
      }
    },

    async loadMore() {
      if (this.loadingMore || this.noMore) return;
      this.loadingMore = true;
      try {
        const rows = await db.queryPage(this.offset, this.pageSize);
        if (!rows || rows.length === 0) {
          this.noMore = true;
        } else {
          this.list = this.list.concat(rows);
          this.offset += rows.length;

          if (rows.length < this.pageSize) this.noMore = true;
          if (this.totalCount > 0 && this.list.length >= this.totalCount) this.noMore = true;
        }
      } catch (e) {
        console.log("[gallery] queryPage error:", e);
      } finally {
        this.loadingMore = false;
      }
    },

    async onPullRefresh() {
      this.refreshing = true;
      try {
        await this.refreshAll();
      } finally {
        this.refreshing = false;
      }
    },

    async onScrollToLower() {
      await this.loadMore();
    },

    async onLoadBarClick() {
      if (this.loadingMore || this.noMore) return;
      await this.loadMore();
    },

    logout() {
      auth.logout && auth.logout();
      uni.reLaunch({ url: "/pages/login/login" });
    },

    getThumb(item) {
      return item.localPath || item.thumbPath || item.originalPath || "";
    },
    getOriginal(item) {
      return item.localPath || item.originalPath || item.thumbPath || "";
    },
    getName(item) {
      return item.displayName || item.code || "";
    },

    preview(item) {
      const url = this.getOriginal(item);
      if (!url) return;
      uni.previewImage({ urls: [url] });
    },

    async onLongPress(item) {
      const itemList = this.isAdmin ? ["查看详情", "重命名", "删除图片"] : ["查看详情"];

      uni.showActionSheet({
        itemList,
        success: async (res) => {
          const pick = itemList[res.tapIndex];
          if (pick === "查看详情") await this.showDetail(item);
          else if (pick === "重命名") this.renameItem(item);
          else if (pick === "删除图片") this.deleteItem(item);
        }
      });
    },

    async showDetail(item) {
      const src = this.getOriginal(item);
      const name = this.getName(item);

      let source = "OpenMoji";
      if (item.localPath) {
        if (item.sourceType === "camera") source = "相机";
        else if (item.sourceType === "album") source = "本地相册";
        else source = "其他";
      }

      let w = 0, h = 0;
      await new Promise((resolve) => {
        uni.getImageInfo({
          src,
          success: (r) => {
            w = r.width || 0;
            h = r.height || 0;
            resolve();
          },
          fail: () => resolve()
        });
      });

      let bytesText = "-";
      // #ifdef APP-PLUS
      try {
        const fsUrl = this.toFsUrl(src, item);
        const bytes = await this.getFileSizeBytes(fsUrl);
        bytesText = this.formatBytes(bytes);
      } catch (e) {
        bytesText = "-";
      }
      // #endif

      uni.showModal({
        title: "图片详情",
        showCancel: false,
        content:
          `名称：${name || "-"}\n` +
          `来源：${source}\n` +
          `尺寸：${w && h ? `${w} × ${h}px` : "-"}\n` +
          `大小：${bytesText}`
      });
    },

    toFsUrl(src, item) {
      if (!src) return src;
      if (!item.localPath && src.startsWith("/")) return "_www" + src;
      return src;
    },

    getFileSizeBytes(fsUrl) {
      return new Promise((resolve, reject) => {
        plus.io.resolveLocalFileSystemURL(
          fsUrl,
          (entry) => {
            entry.getMetadata(
              (meta) => resolve(typeof meta.size === "number" ? meta.size : 0),
              reject
            );
          },
          reject
        );
      });
    },

    openAdminMenu() {
      if (!this.isAdmin) return;

      uni.showActionSheet({
        itemList: ["拍照上传", "从相册上传", "重建图库索引"],
        success: async (res) => {
          const idx = res.tapIndex;
          if (idx === 0) this.pickAndUpload("camera");
          else if (idx === 1) this.pickAndUpload("album");
          else if (idx === 2) this.resetDbConfirm();
        }
      });
    },

    pickAndUpload(source) {
      if (!this.isAdmin) return;

      // #ifdef APP-PLUS
      uni.chooseImage({
        count: 9,
        sizeType: ["original", "compressed"],
        sourceType: [source],
        success: async (res) => {
          const files = res.tempFilePaths || [];
          const tempFiles = res.tempFiles || [];

          let total = 0;
          for (const f of tempFiles) {
            if (f && typeof f.size === "number") total += f.size;
          }
          if (files.length) {
            uni.showToast({
              title: `${files.length} 张 · 总大小 ${this.formatBytes(total)}`,
              icon: "none",
              duration: 1800
            });
          }

          if (!files.length) return;

          uni.showLoading({ title: "处理中...", mask: true });
          try {
            for (const srcPath of files) {
              await this.saveUploadAndInsert(srcPath, source);
            }
            uni.showToast({ title: "已添加到图库", icon: "none" });
            await this.refreshAll();
          } catch (e) {
            console.log("[upload] failed:", e);
            uni.showToast({ title: "上传失败", icon: "none" });
          } finally {
            uni.hideLoading();
          }
        }
      });
      // #endif
    },

    saveUploadAndInsert(srcPath, sourceType) {
      return new Promise((resolve, reject) => {
        const ext = (srcPath.split(".").pop() || "jpg").toLowerCase();
        const fileName = `U_${Date.now()}_${Math.floor(Math.random() * 10000)}.${ext}`;

        plus.io.resolveLocalFileSystemURL(
          srcPath,
          (entry) => {
            plus.io.resolveLocalFileSystemURL(
              "_doc/",
              (docEntry) => {
                docEntry.getDirectory(
                  "emoji_uploads",
                  { create: true },
                  (dir) => {
                    entry.copyTo(
                      dir,
                      fileName,
                      async (newEntry) => {
                        try {
                          const localPath = newEntry.toURL();
                          await db.insertUploaded({ displayName: fileName, localPath, sourceType });
                          resolve();
                        } catch (e) {
                          reject(e);
                        }
                      },
                      reject
                    );
                  },
                  reject
                );
              },
              reject
            );
          },
          reject
        );
      });
    },

    resetDbConfirm() {
      uni.showModal({
        title: "重建图库",
        content: "将清空当前索引并重新扫描 OpenMoji 目录生成数据库记录（已上传图片也会被清除）。是否继续？",
        success: async (r) => {
          if (!r.confirm) return;
          await this.resetDb();
        }
      });
    },

    async resetDb() {
      // #ifdef APP-PLUS
      uni.showLoading({ title: "重建中...", mask: true });
      try {
        await db.initSchema();
        const n = await db.resetAndReimportOpenmoji();
        uni.showToast({ title: `已导入 ${n} 条`, icon: "none" });
        await this.refreshAll();
      } catch (e) {
        console.log("[reset] failed:", e);
        uni.showToast({ title: "重建失败", icon: "none" });
      } finally {
        uni.hideLoading();
      }
      // #endif
    },

    renameItem(item) {
      const oldName = this.getName(item);
      uni.showModal({
        title: "重命名",
        editable: true,
        placeholderText: oldName,
        success: async (r) => {
          if (!r.confirm) return;
          const val = (r.content || "").trim();
          if (!val) return;
          try {
            await db.renameEmoji(item.id, val);
            uni.showToast({ title: "已更新", icon: "none" });

            await this.refreshAll();
          } catch (e) {
            console.log("[rename] fail:", e);
            uni.showToast({ title: "失败", icon: "none" });
          }
        }
      });
    },

    deleteItem(item) {
      uni.showModal({
        title: "删除图片",
        content: "确定删除这条记录吗？",
        success: async (r) => {
          if (!r.confirm) return;
          try {
            await db.deleteEmoji(item.id);
            uni.showToast({ title: "已删除", icon: "none" });
            await this.refreshAll();
          } catch (e) {
            console.log("[delete] fail:", e);
            uni.showToast({ title: "删除失败", icon: "none" });
          }
        }
      });
    },

    formatBytes(b) {
      const bytes = Number(b) || 0;
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
    }
  }
};
</script>

<style>
.page { background: #f5f6f8; min-height: 100vh; }
.top { padding: 18px 16px 10px; }

.hero {
  background:#f3f4f6; border-radius:18px; padding:14px;
  display:flex; flex-direction:row; align-items:center; justify-content:space-between;
}
.heroLeft { display:flex; flex-direction:row; align-items:center; }
.logo { width:44px; height:44px; border-radius:14px; margin-right:10px; background:#fff; }
.heroText { display:flex; flex-direction:column; }
.heroMain { font-size:18px; font-weight:800; color:#111827; }
.heroSub { margin-top:2px; font-size:13px; color:#6b7280; }
.btnGhost {
  border-radius:999px; padding:0 14px; height:34px; line-height:34px;
  font-size:14px; background:#fff; color:#111827; border:1px solid #e5e7eb;
}

.gridWrap { height: calc(100vh - 120px); }
.grid {
  padding: 6px 12px 0px;
  display:flex; flex-direction:row; flex-wrap:wrap;
}
.cell { width:25%; padding:6px; box-sizing:border-box; }

.card{
  background:#fff;
  border-radius:16px;
  overflow:hidden;
  box-shadow:0 10px 30px rgba(0,0,0,0.06);
  aspect-ratio: 1 / 1;
  display: flex;
  align-items: stretch;
  justify-content: stretch;
}
.img{
  width: 100%;
  height: 100%;
  background:#f3f4f6;
}

.nameBox{
  margin-top: 6px;
  height: 48px;
  padding: 0 2px;
  box-sizing: border-box;
  display: flex;
  align-items: flex-start;
  justify-content: center;
}
.name{
  font-size: 11px;
  color: #374151;
  text-align: center;
  line-height: 16px;
  white-space: normal;
  word-break: break-all;
  overflow: hidden;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

.loading { padding:14px 0 8px; text-align:center; color:#9ca3af; font-size:12px; }

.loadBar{
  margin: 8px 12px 0;
  padding: 10px 12px;
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  display: flex;
  justify-content: center;
  align-items: center;
}
.loadBar.disabled{ opacity: 0.6; }
.loadBarText{ font-size: 12px; color: #6b7280; }

.fab {
  position:fixed; right:16px; bottom:22px;
  width:56px; height:56px; border-radius:28px;
  background:#22c55e; display:flex; align-items:center; justify-content:center;
  box-shadow:0 14px 40px rgba(34,197,94,0.35);
}
.fabIcon { color:#fff; font-size:28px; font-weight:700; }
</style>
