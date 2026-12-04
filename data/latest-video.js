/**
 * ملف بيانات آخر فيديو على يوتيوب (يتحدث تلقائيًا عبر GitHub Actions عند النشر)
 * عند الإطلاق المبدئي يكون videoId = null حتى يشتغل الـ Workflow ويجلب أحدث فيديو فعلي.
 */
window.BOD_LATEST_VIDEO = {
  videoId: null,
  title: "",
  publishedAt: "",
  url: "https://www.youtube.com/@BodRealYT",
  thumbnail: "",
  isShort: false,
  recent: [],
};
