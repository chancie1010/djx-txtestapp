<script>
const db = require("./common/db.js");

function readDir(url) {
  return new Promise((resolve, reject) => {
    plus.io.resolveLocalFileSystemURL(
      url,
      entry => {
        const reader = entry.createReader();
        reader.readEntries(entries => resolve(entries), reject);
      },
      reject
    );
  });
}

export default {
  onLaunch() {
    // #ifdef APP-PLUS
    console.log("[app] onLaunch start at App.vue");
    this.initInBackground();
    // #endif
  },
  methods: {
    async initInBackground() {
      // #ifdef APP-PLUS
      console.log("[app] begin background init at App.vue");
      try {
        const result = await this.ensureDbInited();
        console.log("[app] background init finished:", result);
      } catch (e) {
        console.error("[app] background init failed:", e);
      }
      // #endif
    },

    async ensureDbInited() {
      // #ifdef APP-PLUS
      await db.initSchema();

      const inited = await db.getMeta("inited_openmoji");
      if (inited === "1") {
        return { done: true, skipped: true };
      }

      console.log("[init] start scanning openmoji thumbs...");
      const thumbEntries = await readDir("_www/static/openmoji/thumb");

      const pngs = (thumbEntries || [])
        .filter(e => e.isFile && /\.png$/i.test(e.name))
        .map(e => e.name);

      console.log("[init] thumbs count:", pngs.length);

      const records = pngs.map(fn => {
        const code = fn.replace(/\.png$/i, "");
        return {
          code,
          thumbPath: `/static/openmoji/thumb/${fn}`,
          originalPath: `/static/openmoji/original/${fn}`
        };
      });

      const batchSize = 300;
      let inserted = 0;
      for (let i = 0; i < records.length; i += batchSize) {
        const chunk = records.slice(i, i + batchSize);
        const n = await db.insertBatch(chunk);
        inserted += n;
      }

      await db.setMeta("inited_openmoji", "1");
      console.log("[init] DB init done. records=", records.length, "inserted=", inserted);

      return { done: true, inserted, total: records.length };
      // #endif
    }
  }
};
</script>

<style>

</style>
