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
    log.info(`正在採集文章: ${request.url}`);

    // 等待文章本體加載
    await page.waitForSelector('h2', { timeout: 15000 });

    // 抓取核心資訊：包含標題、內容與留言數
    const results = await page.evaluate(() => {
        // 1. 抓取標題 (對應截圖中的 h2)
        const title = document.querySelector('h2')?.innerText || '';

        // 2. 抓取內文 (對應截圖中 p 標籤內的 span)
        // 我們選取所有 p 標籤，並將其內部的文字組合起來
        const paragraphs = Array.from(document.querySelectorAll('p'))
            .map(p => p.innerText.trim())
            .filter(text => text.length > 0);
        
        const content = paragraphs.join('\n');

        // 3. 抓取發文時間 (通常在 time 標籤)
        const publishedAt = document.querySelector('time')?.getAttribute('datetime') || '';

        return {
            title,
            content,
            publishedAt,
        };
    });

    if (!results.content) {
        log.warning(`未能抓取到內文，請檢查網頁是否加載完全: ${request.url}`);
    }

    // 將高品質數據存入 Dataset，供 n8n 串接 AI 進行分析
    await Dataset.pushData({
        ...results,
        url: request.url,
        scrapedAt: new Date().toISOString(),
    });
});