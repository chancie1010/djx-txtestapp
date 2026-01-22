<template>
  <view class="wrap">
    <image class="preview" :src="src" mode="aspectFit"></image>

    <view class="card">
      <view class="row">
        <text class="label">名称</text>
        <text class="value">{{ name || "-" }}</text>
      </view>
      <view class="row">
        <text class="label">尺寸</text>
        <text class="value">{{ sizeText }}</text>
      </view>
      <view class="row">
        <text class="label">大小</text>
        <text class="value">{{ fileText }}</text>
      </view>
      <view class="row">
        <text class="label">来源</text>
        <text class="value">{{ sourceText }}</text>
      </view>
    </view>

    <view class="tips">长按图库里的图片可打开此页</view>
  </view>
</template>

<script>
export default {
  data() {
    return {
      src: "",
      name: "",
      type: "",
      width: 0,
      height: 0,
      bytes: null
    };
  },
  computed: {
    sizeText() {
      if (!this.width || !this.height) return "-";
      return `${this.width} × ${this.height}px`;
    },
    fileText() {
      if (this.bytes === null) return "-";
      const b = this.bytes;
      if (b < 1024) return `${b} B`;
      if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
      return `${(b / 1024 / 1024).toFixed(2)} MB`;
    },
    sourceText() {
      if (this.type === "upload") return "相册上传";
      if (this.type === "openmoji") return "OpenMoji";
      return "-";
    }
  },
  onLoad(query) {
    this.src = decodeURIComponent(query.src || "");
    this.name = decodeURIComponent(query.name || "");
    this.type = query.type || "";
    this.loadInfo();
  },
  methods: {
    async loadInfo() {
      await new Promise((resolve) => {
        uni.getImageInfo({
          src: this.src,
          success: (r) => {
            this.width = r.width || 0;
            this.height = r.height || 0;
            resolve();
          },
          fail: () => resolve()
        });
      });

      // #ifdef APP-PLUS
      try {
        const fsUrl = this.toFsUrl(this.src, this.type);
        await this.readBytes(fsUrl);
      } catch (e) {
        console.log("[detail] readBytes fail:", e);
      }
      // #endif
    },

    toFsUrl(src, type) {
      if (!src) return "";
      if (type === "openmoji" && src.startsWith("/")) {
        return "_www" + src;
      }
      return src;
    },

    readBytes(fsUrl) {
      return new Promise((resolve, reject) => {
        plus.io.resolveLocalFileSystemURL(
          fsUrl,
          (entry) => {
            entry.getMetadata(
              (meta) => {
                this.bytes = typeof meta.size === "number" ? meta.size : null;
                resolve();
              },
              reject
            );
          },
          reject
        );
      });
    }
  }
};
</script>

<style>
.wrap {
  padding: 16px;
}
.preview {
  width: 100%;
  height: 280px;
  border-radius: 16px;
  background-color: #f3f4f6;
}
.card {
  margin-top: 14px;
  padding: 14px 14px;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 10px 30px rgba(0,0,0,0.06);
}
.row {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px solid #f0f0f0;
}
.row:last-child { border-bottom: none; }
.label {
  color: #6b7280;
  font-size: 13px;
}
.value {
  color: #111827;
  font-size: 14px;
  max-width: 70%;
  text-align: right;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tips {
  margin-top: 12px;
  text-align: center;
  color: #9ca3af;
  font-size: 12px;
}
</style>
