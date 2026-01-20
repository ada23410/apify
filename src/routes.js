import { createPuppeteerRouter, Dataset } from 'crawlee';
import { sleep } from 'crawlee';

export const router = createPuppeteerRouter();

// 預設路由：負責從看板列表頁面抓取所有文章連結
router.addDefaultHandler(async ({ page, enqueueLinks, log }) => {
    log.info('正在檢索文章列表...');
    // 模擬真人捲動頁面以加載更多文章
   // 現在 page 已經定義，可以正常執行了
    for (let i = 0; i < 3; i++) {
        log.info(`正在向下捲動第 ${i + 1} 次...`);
        await page.evaluate(() => window.scrollBy(0, window.innerHeight));
        
        // 建議：使用新的等待語法 (Crawlee 推薦)
        await sleep(2000);
    }

    await enqueueLinks({
        globs: ['https://www.dcard.tw/f/insurance/p/*'],
        label: 'DETAIL',
    });
});

// 細節路由：進入文章頁面抓取全文內容
router.addHandler('DETAIL', async ({ page, request, log }) => {
    const title = await page.title();
    log.info(`正在採集非結構化數據: ${title}`, { url: request.url });

    // 等待文章本體加載
    await page.waitForSelector('article');

    // 抓取核心資訊：包含標題、內容與留言數
    const results = await page.evaluate(() => {
        const titleEl = document.querySelector('h1');
        const contentEl = document.querySelector('article section');
        const timeEl = document.querySelector('time');

        return {
            title: titleEl ? titleEl.innerText : '',
            content: contentEl ? contentEl.innerText : '',
            publishedAt: timeEl ? timeEl.getAttribute('datetime') : '',
            source: 'Dcard'
        };
    });

    // 將高品質數據存入 Dataset，供 n8n 串接 AI 進行分析
    await Dataset.pushData({
        ...results,
        url: request.url,
        scrapedAt: new Date().toISOString(),
    });
});