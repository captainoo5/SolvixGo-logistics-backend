import { CronJob } from "cron";
import http from "http";
import https from "https";

const job = new CronJob("*/14 * * * *", function() {
    const apiUrl = process.env.API_URL || `http://localhost:${process.env.PORT || 5000}/api/v1/health`;
    console.log(`[Cron] Executing keep-alive ping to ${apiUrl}`);
    const client = apiUrl.startsWith("https") ? https : http;
    client
    .get(apiUrl, (res) => {
        if(res.statusCode === 200){
            console.log("[Cron] Keep-alive ping OK");
        }else{
            console.log(`[Cron] Keep-alive ping Error: Status code ${res.statusCode}`);
        }
    })
    .on("error", (e) => {
        console.log("[Cron] Keep-alive ping Error:", e.message);
    });
});

export default job;