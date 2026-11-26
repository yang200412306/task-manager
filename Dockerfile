# 通用容器镜像：可用于云服务器、Docker、Railway、Zeabur、Koyeb 等任何支持容器的平台
FROM node:20-alpine

WORKDIR /app

# 先装依赖，利用镜像层缓存
COPY package*.json ./
RUN npm install --omit=dev

# 再拷贝源码
COPY server.js ./
COPY public ./public
COPY supabase ./supabase

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

CMD ["node", "server.js"]
