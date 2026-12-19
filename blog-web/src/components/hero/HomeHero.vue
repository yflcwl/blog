<template>
  <section class="hero">
    <h1 v-if="title">{{ title }}</h1>
    <h1 v-else><span>Hello,</span> <em>World.</em></h1>
    <p>{{ intro.trim() || '记录技术，沉淀思考，偶尔写写生活。' }}</p>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  title: string
  intro: string
}>()
</script>

<style scoped>
.hero {
  padding: clamp(54px, 6vw, 88px) 0 clamp(80px, 8vw, 110px);
}
h1 {
  font: 500 clamp(48px, 6.4vw, 82px)/1.12 var(--serif);
  letter-spacing: -.044em;
  color: var(--text-heading);
  overflow-wrap: anywhere;
  text-wrap: balance;
}
.hero h1 > * { display: inline-block; }
em {
  background: linear-gradient(108deg, #204bdd, #216eff 29%, #089fef 49%, #216eff 70%, #204bdd);
  background-size: 200% 100%;
  background-clip: text;
  color: transparent;
  padding-right: .06em;
  white-space: nowrap;
}
p {
  max-width: 42em;
  margin-top: 20px;
  color: #49617e;
  text-wrap: pretty;
  font-size: 16px;
  line-height: 1.9;
  overflow-wrap: anywhere;
}
@media (max-width: 760px) {
  .hero { padding: 38px 0 60px; }
}
@media (max-width: 639px) {
  h1 { font-size: clamp(42px, 13.5vw, 68px); }
  p { font-size: 15px; margin-top: 16px; }
}
@media (prefers-reduced-motion: no-preference) {
  em { animation: blueFlow 7s ease-in-out infinite alternate; }
  @keyframes blueFlow { to { background-position: 100% 0; } }
}
@media (forced-colors: active) {
  em { color: CanvasText; }
}
</style>
