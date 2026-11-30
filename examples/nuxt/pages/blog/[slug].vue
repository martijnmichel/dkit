<script setup lang="ts">
import { BlogDetail } from "@/components/dkit/blog/BlogDetail.vue"

const route = useRoute()
const slug = computed(() => String(route.params.slug ?? ""))
</script>

<template>
  <BlogDetail :slug="slug" />
</template>
