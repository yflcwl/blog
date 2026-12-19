<template>
  <div class="view-enter max-w-3xl mx-auto space-y-8 min-w-0">
    <header class="page-heading space-y-2">
      <h1 class="text-3xl sm:text-4xl font-bold text-inkHeading tracking-tight break-words">
        技术项目
      </h1>
      <p class="text-sm text-inkMuted">项目与相关实践记录</p>
    </header>

    <p
      v-if="viewItems.length === 0"
      class="py-12 text-center text-sm text-inkMuted"
      data-projects-empty
    >
      还没有项目
    </p>

    <section v-else class="space-y-5" aria-label="项目列表">
      <div class="border-t border-slate-200">
        <article
          v-for="project in viewItems"
          :key="project.slug"
          class="project-card group py-6 sm:py-8 border-b border-slate-200 min-w-0"
          :data-project-card="project.slug"
        >
          <div class="min-w-0 space-y-2">
            <h2 class="text-lg sm:text-[21px] font-semibold leading-snug text-inkHeading break-words">
              {{ project.name }}
            </h2>
            <p class="text-sm sm:text-[15px] text-[#52647b] leading-relaxed break-words">
              {{ project.summary }}
            </p>
          </div>

          <ul v-if="project.stack.length" class="flex flex-wrap gap-2 mt-4" aria-label="技术栈">
            <li
              v-for="(tech, index) in project.stack"
              :key="`${tech}-${index}`"
              class="stack-tag text-xs px-2.5 py-1 rounded-full bg-white/75 border border-blue-100 text-blue-700 max-w-full break-words"
            >
              {{ tech }}
            </li>
          </ul>

          <div
            v-if="project.repoUrl || project.demoUrl"
            class="flex flex-wrap items-center gap-2.5 mt-4"
            data-project-actions
          >
            <a
              v-if="project.repoUrl"
              :href="project.repoUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="action action-sm"
              data-project-link="repo"
            >
              源码仓库
            </a>
            <a
              v-if="project.demoUrl"
              :href="project.demoUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="action action-sm"
              data-project-link="demo"
            >
              在线演示
            </a>
          </div>

          <div
            v-if="project.showRelated"
            class="mt-5 pt-4 border-t border-slate-100 min-w-0"
            data-project-related
          >
            <div class="text-xs font-medium text-inkMuted mb-2">相关文章</div>
            <ul class="space-y-1.5">
              <template v-for="related in project.related" :key="related.slug">
                <li v-if="related.status === 'ready'" class="min-w-0">
                  <RouterLink
                    :to="{ name: 'post', params: { slug: related.slug } }"
                    class="project-related-link inline-flex max-w-full text-sm text-glacierPrimary hover:text-glacierSecondary transition-colors break-words"
                    :data-related-slug="related.slug"
                  >
                    {{ related.title }}
                  </RouterLink>
                </li>
                <li v-else-if="related.status === 'loading'" class="min-w-0">
                  <span class="text-xs text-inkMuted" data-related-loading>相关文章加载中…</span>
                </li>
              </template>
            </ul>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { getPost } from '../api/posts'
import { projects, type ProjectItem } from '../data/projects'
import { safeExternalUrl, uniqueSlugs } from '../utils/projectLinks'

const props = withDefaults(defineProps<{ items?: ProjectItem[] }>(), {
  items: () => projects,
})

type RelatedStatus = 'loading' | 'ready' | 'missing'

interface RelatedEntry {
  status: RelatedStatus
  title: string
}

interface RelatedView {
  slug: string
  status: RelatedStatus
  title: string
}

interface ProjectView {
  slug: string
  name: string
  summary: string
  stack: string[]
  repoUrl: string | null
  demoUrl: string | null
  related: RelatedView[]
  showRelated: boolean
}

const related = reactive(new Map<string, RelatedEntry>())
let disposed = false

async function loadRelated(slug: string) {
  if (related.has(slug)) {
    return
  }
  related.set(slug, { status: 'loading', title: '' })
  try {
    const post = await getPost(slug)
    if (disposed) {
      return
    }
    const title = typeof post?.title === 'string' ? post.title.trim() : ''
    related.set(slug, title ? { status: 'ready', title } : { status: 'missing', title: '' })
  } catch {
    if (disposed) {
      return
    }
    related.set(slug, { status: 'missing', title: '' })
  }
}

const requestedSlugs = computed(() => {
  const seen = new Set<string>()
  const result: string[] = []
  for (const item of props.items) {
    for (const slug of uniqueSlugs(item.relatedPostSlugs)) {
      if (!seen.has(slug)) {
        seen.add(slug)
        result.push(slug)
      }
    }
  }
  return result
})

watch(
  requestedSlugs,
  (slugs) => {
    for (const slug of slugs) {
      if (!related.has(slug)) {
        void loadRelated(slug)
      }
    }
  },
  { immediate: true },
)

const viewItems = computed<ProjectView[]>(() =>
  props.items.map((item) => {
    const relatedViews: RelatedView[] = uniqueSlugs(item.relatedPostSlugs).map((slug) => {
      const entry = related.get(slug)
      return {
        slug,
        status: entry?.status ?? 'missing',
        title: entry?.title ?? '',
      }
    })
    return {
      slug: item.slug,
      name: item.name,
      summary: item.summary,
      stack: item.stack,
      repoUrl: safeExternalUrl(item.repoUrl),
      demoUrl: safeExternalUrl(item.demoUrl),
      related: relatedViews,
      showRelated: relatedViews.some(
        (entry) => entry.status === 'ready' || entry.status === 'loading',
      ),
    }
  }),
)

onBeforeUnmount(() => {
  disposed = true
})
</script>

<style scoped>
.project-card {
  position: relative;
  isolation: isolate;
}
.project-card::before {
  content: "";
  position: absolute;
  inset: 3px -18px;
  z-index: -1;
  background: linear-gradient(110deg, #f6faff, #edf5ff);
  border-radius: 16px;
  opacity: 0;
  transition: opacity .24s;
}
.project-card:hover::before,
.project-card:focus-within::before {
  opacity: 1;
}
.project-card h2,
.project-card p,
.project-related-link,
.stack-tag {
  overflow-wrap: anywhere;
}
@media (max-width: 639px) {
  .project-card::before {
    inset-inline: -10px;
  }
}
</style>
