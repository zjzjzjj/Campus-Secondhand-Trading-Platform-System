import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://localhost:3000";
let passed = 0;
let failed = 0;

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failed += 1;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function request(method, urlPath, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.cookie) headers.cookie = options.cookie;
  let body = options.body;
  if (body !== undefined && !(body instanceof FormData)) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(body);
  }
  const response = await fetch(BASE + urlPath, { method, headers, body, redirect: "manual" });
  const json = await response.json().catch(() => ({}));
  const setCookies = response.headers.getSetCookie?.() ?? [];
  const cookie = setCookies.find((item) => item.startsWith("campus_session="))?.split(";")[0];
  return { status: response.status, json, cookie };
}

async function login(email) {
  const result = await request("POST", "/api/auth/login", {
    body: { email, password: "Demo123456!" },
  });
  if (result.status !== 200 || !result.cookie) throw new Error(`登录失败 ${email}`);
  return result.cookie;
}

const buyer = await login("buyer@demo.edu.cn");
const seller = await login("seller@demo.edu.cn");
const admin = await login("admin@demo.edu.cn");

console.log("\n[1] 动态流与筛选");
const feed = await request("GET", "/api/community/posts");
check("未登录可浏览发现流", feed.status === 200 && feed.json.data.items.length === 12 && feed.json.data.hasMore === true);
const firstPageIds = feed.json.data.items.map((item) => item.id);
const page2 = await request("GET", `/api/community/posts?cursor=${encodeURIComponent(feed.json.data.nextCursor)}`);
check(
  "游标分页不重复",
  page2.status === 200 && page2.json.data.items.every((item) => !firstPageIds.includes(item.id)),
);
const studyFeed = await request("GET", "/api/community/posts?category=study");
check("分类筛选只返回学习笔记", studyFeed.status === 200 && studyFeed.json.data.items.length === 4 && studyFeed.json.data.items.every((item) => item.category === "study"));
const searchFeed = await request("GET", `/api/community/posts?q=${encodeURIComponent("图书馆")}`);
check("关键词搜索命中描述内容", searchFeed.status === 200 && searchFeed.json.data.items.some((item) => item.id === "p_01"));
const followingGuest = await request("GET", "/api/community/posts?tab=following");
check("未登录关注流返回空列表", followingGuest.status === 200 && followingGuest.json.data.items.length === 0);
const followingBuyer = await request("GET", "/api/community/posts?tab=following", { cookie: buyer });
check("登录用户关注流包含已关注作者笔记", followingBuyer.status === 200 && followingBuyer.json.data.items.some((item) => item.author.id === "u_chen"));

console.log("\n[2] 发布校验与权限");
const unauthCreate = await request("POST", "/api/community/posts", { body: {} });
check("未登录发布返回 401", unauthCreate.status === 401);
const basePost = {
  title: "测试笔记：期末自习好去处",
  content: "这是一条用于接口测试的校园圈笔记，包含足够长度的正文内容。",
  category: "study",
  campusArea: "东校区",
  listingId: null,
  images: [{ url: "/demo/community/library-study.webp", width: 1080, height: 789 }],
};
const emptyImages = await request("POST", "/api/community/posts", { cookie: buyer, body: { ...basePost, images: [] } });
check("至少上传一张图片", emptyImages.status === 422);
const badImage = await request("POST", "/api/community/posts", { cookie: buyer, body: { ...basePost, images: [{ url: "https://evil.example.com/a.jpg", width: 100, height: 100 }] } });
check("拒绝站外图片地址", badImage.status === 422);
const sensitivePost = await request("POST", "/api/community/posts", { cookie: buyer, body: { ...basePost, title: "校园贷经验分享" } });
check("敏感词拦截发布", sensitivePost.status === 422);
const otherListing = await request("POST", "/api/community/posts", { cookie: buyer, body: { ...basePost, category: "market", listingId: "l_01" } });
check("不能关联他人的闲置", otherListing.status === 422);

const uploadForm = new FormData();
const localImage = path.resolve(process.cwd(), "public/demo/community/library-study.webp");
const fileBuffer = fs.readFileSync(fs.existsSync(localImage) ? localImage : path.resolve(process.cwd(), "apps/web/public/demo/community/library-study.webp"));
uploadForm.append("file", new Blob([fileBuffer], { type: "image/webp" }), "library-study.webp");
const upload = await request("POST", "/api/upload", { cookie: seller, body: uploadForm });
check("发布图片上传成功", upload.status === 201 && /^\/api\/files\/listings\//.test(upload.json.data?.url ?? ""));

const created = await request("POST", "/api/community/posts", {
  cookie: seller,
  body: {
    title: "测试发布：出闲置前先晒一下",
    content: "换了新键盘，把闲置的 Keychron K3 和护眼台灯整理出来，先发一条笔记记录使用感受，有需要的同学可以看看主页闲置。",
    category: "market",
    campusArea: "东校区",
    listingId: "l_03",
    images: [{ url: upload.json.data.url, width: 1080, height: 789 }],
  },
});
check("登录用户可发布带图并关联自己的闲置", created.status === 201 && Boolean(created.json.data?.id));
const postId = created.json.data.id;
const detail = await request("GET", `/api/community/posts/${postId}`, { cookie: seller });
check("详情返回作者、图片与关联闲置", detail.status === 200 && detail.json.data.listing?.id === "l_03" && detail.json.data.images.length === 1);
const linkedFeed = await request("GET", `/api/community/posts?q=${encodeURIComponent("测试发布")}`);
check("新笔记可被搜索到", linkedFeed.status === 200 && linkedFeed.json.data.items[0]?.id === postId);

const patchForbidden = await request("PATCH", `/api/community/posts/${postId}`, {
  cookie: buyer,
  body: { ...basePost, title: "越权修改标题" },
});
check("非作者不能编辑笔记", patchForbidden.status === 403);
const patched = await request("PATCH", `/api/community/posts/${postId}`, {
  cookie: seller,
  body: {
    title: "测试发布：键鼠桌面好物分享",
    content: "换了新键盘，把闲置的 Keychron K3 和护眼台灯整理出来，先发一条笔记记录使用感受，有需要的同学可以看看主页闲置。",
    category: "market",
    campusArea: "东校区",
    listingId: "l_03",
    images: [{ url: upload.json.data.url, width: 1080, height: 789 }],
  },
});
check("作者可以编辑笔记", patched.status === 200);

console.log("\n[3] 点赞、收藏与评论");
const like1 = await request("POST", `/api/community/posts/${postId}/like`, { cookie: buyer });
check("首次点赞计数 +1", like1.status === 200 && like1.json.data.liked === true && like1.json.data.likeCount === 1);
const like2 = await request("POST", `/api/community/posts/${postId}/like`, { cookie: buyer });
check("重复点赞保持幂等", like2.status === 200 && like2.json.data.likeCount === 1);
const unlike = await request("DELETE", `/api/community/posts/${postId}/like`, { cookie: buyer });
check("取消点赞计数 -1", unlike.status === 200 && unlike.json.data.likeCount === 0);
const unlike2 = await request("DELETE", `/api/community/posts/${postId}/like`, { cookie: buyer });
check("重复取消点赞保持幂等", unlike2.status === 200 && unlike2.json.data.likeCount === 0);

const fav1 = await request("POST", `/api/community/posts/${postId}/favorite`, { cookie: buyer });
check("收藏计数 +1", fav1.status === 200 && fav1.json.data.favorited === true && fav1.json.data.favoriteCount === 1);
const fav2 = await request("DELETE", `/api/community/posts/${postId}/favorite`, { cookie: buyer });
check("取消收藏计数 -1", fav2.status === 200 && fav2.json.data.favoriteCount === 0);

const commentBad = await request("POST", `/api/community/posts/${postId}/comments`, { cookie: buyer, body: { content: "校园贷" } });
check("评论敏感词拦截", commentBad.status === 422);
const comment = await request("POST", `/api/community/posts/${postId}/comments`, { cookie: buyer, body: { content: "键盘还在吗？想约时间看看手感。" } });
check("发表评论成功", comment.status === 201 && Boolean(comment.json.data?.id));
const commentId = comment.json.data.id;
const commentsList = await request("GET", `/api/community/posts/${postId}/comments`, { cookie: buyer });
check("评论列表包含新评论且评论数同步", commentsList.status === 200 && commentsList.json.data.some((item) => item.id === commentId));
const detailAfterComment = await request("GET", `/api/community/posts/${postId}`);
check("笔记评论计数为 1", detailAfterComment.json.data.commentCount === 1);
const deleteCommentForbidden = await request("DELETE", `/api/community/comments/${commentId}`, { cookie: admin !== buyer ? await login("tang@demo.edu.cn") : buyer });
check("无关用户不能删除评论", deleteCommentForbidden.status === 403);
const deleteComment = await request("DELETE", `/api/community/comments/${commentId}`, { cookie: buyer });
check("评论作者可删除评论", deleteComment.status === 200);
const commentsAfterDelete = await request("GET", `/api/community/posts/${postId}/comments`);
check("删除后评论不再展示", commentsAfterDelete.status === 200 && !commentsAfterDelete.json.data.some((item) => item.id === commentId));

console.log("\n[4] 关注与用户主页");
const selfFollow = await request("POST", "/api/community/users/u_buyer/follow", { cookie: buyer });
check("不能关注自己", selfFollow.status === 400);
const followGuest = await request("POST", "/api/community/users/u_chen/follow");
check("未登录关注返回 401", followGuest.status === 401);
const follow = await request("POST", "/api/community/users/u_buyer/follow", { cookie: seller });
check("关注用户成功", follow.status === 200 && follow.json.data.following === true && follow.json.data.followerCount >= 3);
const followAgain = await request("POST", "/api/community/users/u_buyer/follow", { cookie: seller });
check("重复关注保持幂等", followAgain.status === 200 && followAgain.json.data.followerCount === follow.json.data.followerCount);
const unfollow = await request("DELETE", "/api/community/users/u_buyer/follow", { cookie: seller });
check("取消关注成功", unfollow.status === 200 && unfollow.json.data.following === false && unfollow.json.data.followerCount === follow.json.data.followerCount - 1);
const profile = await request("GET", "/api/community/users/u_buyer", { cookie: seller });
check("用户主页返回资料、统计与笔记", profile.status === 200 && profile.json.data.postCount === 4 && profile.json.data.posts.length === 4);

console.log("\n[5] 举报、评论治理与管理员处置");
const reportOwnPost = await request("POST", "/api/reports", {
  cookie: buyer,
  body: { targetType: "post", targetId: "p_01", reason: "spam", detail: "" },
});
check("不能举报自己的笔记", reportOwnPost.status === 400);
const reportPost = await request("POST", "/api/reports", {
  cookie: buyer,
  body: { targetType: "post", targetId: postId, reason: "spam", detail: "测试举报笔记" },
});
check("可以举报他人笔记", reportPost.status === 201 && Boolean(reportPost.json.data?.id));
const reportPostDuplicate = await request("POST", "/api/reports", {
  cookie: buyer,
  body: { targetType: "post", targetId: postId, reason: "spam", detail: "" },
});
check("重复举报返回 409", reportPostDuplicate.status === 409);

const comment2 = await request("POST", `/api/community/posts/${postId}/comments`, { cookie: buyer, body: { content: "测试评论：这条评论将被管理员隐藏。" } });
const comment2Id = comment2.json.data.id;
const reportComment = await request("POST", "/api/reports", {
  cookie: seller,
  body: { targetType: "comment", targetId: comment2Id, reason: "spam", detail: "测试举报评论" },
});
check("可以举报他人评论", reportComment.status === 201);
const resolveComment = await request("POST", `/api/admin/reports/${reportComment.json.data.id}`, {
  cookie: admin,
  body: { action: "takedown", note: "测试隐藏评论" },
});
check("管理员结案隐藏评论", resolveComment.status === 200);
const commentsAfterAdmin = await request("GET", `/api/community/posts/${postId}/comments`);
check("被隐藏评论从列表消失", !commentsAfterAdmin.json.data.some((item) => item.id === comment2Id));

const resolvePost = await request("POST", `/api/admin/reports/${reportPost.json.data.id}`, {
  cookie: admin,
  body: { action: "takedown", note: "测试隐藏笔记" },
});
check("管理员结案隐藏笔记", resolvePost.status === 200);
const hiddenDetail = await request("GET", `/api/community/posts/${postId}`);
check("隐藏笔记公开详情返回 404", hiddenDetail.status === 404);
const hiddenFeed = await request("GET", `/api/community/posts?q=${encodeURIComponent("测试发布")}`);
check("隐藏笔记不再出现在动态流", hiddenFeed.status === 200 && hiddenFeed.json.data.items.every((item) => item.id !== postId));

const restore = await request("POST", `/api/admin/community/${postId}`, { cookie: admin, body: { action: "restore", note: "测试恢复" } });
check("管理员可恢复笔记", restore.status === 200 && restore.json.data.status === "published");
const restoredDetail = await request("GET", `/api/community/posts/${postId}`);
check("恢复后笔记重新可见", restoredDetail.status === 200);
const hide = await request("POST", `/api/admin/community/${postId}`, { cookie: admin, body: { action: "hide", note: "测试隐藏" } });
check("管理员可单独隐藏笔记", hide.status === 200 && hide.json.data.status === "hidden");
const deleteForbidden = await request("DELETE", `/api/community/posts/${postId}`, { cookie: buyer });
check("非作者不能删除笔记", deleteForbidden.status === 403);
const deletePost = await request("DELETE", `/api/community/posts/${postId}`, { cookie: seller });
check("作者可以删除自己的笔记", deletePost.status === 200);
const deletedDetail = await request("GET", `/api/community/posts/${postId}`);
check("删除后笔记不可访问", deletedDetail.status === 404);

console.log(`\n社区接口冒烟结果：${passed} 通过 / ${failed} 失败`);
if (failed > 0) process.exit(1);