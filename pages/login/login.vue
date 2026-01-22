<template>
  <view class="page">
    <view class="card">
      <view class="top">
        <text class="title">登录</text>
      </view>

      <view class="field">
        <text class="label">用户名</text>
        <view class="inputWrap">
          <input
            class="inp"
            v-model="username"
            placeholder="请输入用户名"
            placeholder-class="ph"
            confirm-type="next"
          />
        </view>
      </view>

      <view class="field">
        <text class="label">密码</text>
        <view class="inputWrap">
          <input
            class="inp"
            :password="!showPwd"
            v-model="password"
            placeholder="请输入密码"
            placeholder-class="ph"
            confirm-type="done"
            @confirm="doLogin"
          />
          <view class="eye" @click="showPwd = !showPwd">
            <text class="eyeText pill">{{ showPwd ? "隐藏密码" : "显示密码️" }}</text>
          </view>
        </view>
      </view>

      <button class="btn" @click="doLogin">登录</button>

      <view class="tip">
        <text class="tipText">登录后进入图库；若需管理功能，请使用管理员账号登陆</text>
      </view>
    </view>
  </view>
</template>

<script>
const auth = require("../../common/auth.js");

export default {
  data() {
    return {
      username: "",
      password: "",
      showPwd: false
    };
  },
  onShow() {
    this.password = "";
    this.showPwd = false;
  },
  methods: {
    doLogin() {
      const u = (this.username || "").trim();
      const p = (this.password || "").trim();

      if (!u || !p) {
        uni.showToast({ title: "请输入用户名和密码", icon: "none" });
        return;
      }

      const ok = auth.login(u, p);
      if (!ok) {
        uni.showToast({ title: "用户名或密码错误", icon: "none" });
        return;
      }

      uni.reLaunch({ url: "/pages/gallery/gallery" });
    }
  }
};
</script>

<style>
.page {
  min-height: 100vh;
  padding: 18px;
  background: #f5f6fa;
  display: flex;
  align-items: center;
  justify-content: center;
}

.card {
  width: 100%;
  max-width: 360px;
  background: rgba(255,255,255,0.92);
  border: 1px solid rgba(0,0,0,0.06);
  border-radius: 20px;
  padding: 18px 16px 16px;
  box-shadow: 0 18px 40px rgba(0,0,0,0.08);
}

.top { margin-bottom: 18px; }
.title { font-size: 22px; font-weight: 800; color: #111; }
.subtitle { margin-top: 4px; font-size: 12px; color: #7a7a7a; }

.field { margin-top: 12px; }
.label { font-size: 12px; color: #666; margin-left: 4px; }

.inputWrap {
  margin-top: 6px;
  height: 44px;
  border-radius: 14px;
  background: #fff;
  border: 1px solid rgba(0,0,0,0.08);
  display: flex;
  align-items: center;
  padding: 0 12px;
}

.inp {
  flex: 1;
  font-size: 14px;
  color: #111;
}

.ph { color: #b5b5b5; }

.eye {
  margin-left: 8px;
  display: flex;
  align-items: center;
}

.eyeText {
  font-size: 11px;
  color: #2f6bff;
  font-weight: 700;
}

.pill {
  padding: 6px 10px;
  border-radius: 999px;
  border: 1px solid rgba(47,107,255,0.35);
  background: rgba(47,107,255,0.08);
  line-height: 1;
}

.btn {
  margin-top: 16px;
  height: 46px;
  line-height: 46px;
  border-radius: 14px;
  background: #2f6bff;
  color: #fff;
  font-size: 15px;
  font-weight: 700;
}

.tip {
  margin-top: 10px;
  display: flex;
  justify-content: center;
}

.tipText {
  font-size: 11px;
  color: #8a8a8a;
  text-align: center; 
}
</style>
