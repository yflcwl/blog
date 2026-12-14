# 前端运行镜像（精简版：本地构建，只传 dist）
# 前提：本地先执行 `npm run build`，把生成的 dist/ 目录上传到本目录（与 Dockerfile 同级）。
# 服务器上不再需要 Node 环境。

FROM nginx:1.27-alpine

# 用自定义 nginx 配置替换默认配置
COPY nginx.conf /etc/nginx/conf.d/default.conf

# 拷贝本地构建产物
COPY dist /usr/share/nginx/html

EXPOSE 80
