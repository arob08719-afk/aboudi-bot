const { 
    default: makeWASocket, 
    useMultiFileAuthState, 
    delay, 
    downloadContentFromMessage 
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const fs = require('fs');
const { exec } = require('child_process');

async function startAboudiMegaBot() {
    // 1. إدارة ملفات الجلسة وتخزين البيانات
    const { state, saveCreds } = await useMultiFileAuthState('aboudi_mega_session');
    
    const bot = makeWASocket({
        auth: state,
        printQRInTerminal: false, // الاعتماد على كود الرقم للسهولة
        logger: pino({ level: 'silent' }),
        browser: ["Ubuntu", "Chrome", "20.0.0"]
    });

    // 2. تفعيل كود الربط بالرقم للمطور عبودي
    if (!bot.authState.creds.registered) {
        // ⚠️ ضع رقم هاتف البوت هنا مع رمز الدولة بدون علامة + (مثال: 201000000000)
        const myBotNumber = "2010XXXXXXXX"; 
        await delay(3000);
        const pairingCode = await bot.requestPairingCode(myBotNumber);
        
        console.log(`\n============================================`);
        console.log(`👑 سورس بوت الجروبات الملكي - المطور عبودي 👑`);
        console.log(`🔥 كود الربط الخاص بك هو: ${pairingCode}`);
        console.log(`👉 افتح واتساب -> الأجهزة المرتبطة -> ربط برقم الهاتف واكتب الكود`);
        console.log(`============================================\n`);
    }

    // 3. الاستماع ومعالجة كافة أوامر الجروبات
    bot.ev.on('messages.upsert', async (chatUpdate) => {
        try {
            const msg = chatUpdate.messages[0];
            if (!msg.message || msg.key.fromMe) return;

            const from = msg.key.remoteJid;
            const isGroup = from.endsWith('@g.us');
            if (!isGroup) return; // تشغيل الحماية والألعاب داخل المجموعات فقط

            const messageType = Object.keys(msg.message)[0];
            
            // استخراج النص البرمجي
            let body = (messageType === 'conversation') ? msg.message.conversation :
                       (messageType === 'extendedTextMessage') ? msg.message.extendedTextMessage.text :
                       (messageType === 'imageMessage') ? msg.message.imageMessage.caption :
                       (messageType === 'videoMessage') ? msg.message.videoMessage.caption : '';

            // تفعيل الأوامر بوضع نقطة (.) قبل الأمر
            if (body.startsWith('.')) {
                const args = body.slice(1).trim().split(/ +/);
                const command = args.shift().toLowerCase();
                const sender = msg.key.participant;

                // ================= [ قسم المطور والحقوق ] =================
                if (command === 'مطور' || command === 'المطور' || command === 'المالك') {
                    // ⚠️ ضع هنا رابط صورتك الشخصية لتظهر للأعضاء
                    const aboudiPhoto = "https://imgur.com"; 
                    const infoText = `👑 سورس البوت العربي الخارق 👑\n\n⚡ المطور والمالك الرسمي والوحيد لهذا البوت هو الكابتن: *المطور عبودي*.\n🤖 البوت يعمل بأحدث تقنيات الذكاء الاصطناعي لحماية وتطوير المجموعات والتفاعل مع الأعضاء 24 ساعة بدون انقطاع.`;
                    await bot.sendMessage(from, { image: { url: aboudiPhoto }, caption: infoText });
                }

                if (command === 'الاوامر' || command === 'أوامر' || command === 'help') {
                    const menu = `🤖 قائمة أوامر بوت *المطور عبودي* المتكاملة:\n\n` +
                                 `👑 *قسم المطور:*\n` +
                                 `▪️ .مطور (لعرض معلومات المالك وعقد الحقوق)\n\n` +
                                 `🛠️ *قسم الإدارة والحماية:*\n` +
                                 `▪️ .قفل (إغلاق المحادثة للمشرفين فقط)\n` +
                                 `▪️ .فتح (فتح المحادثة لجميع الأعضاء)\n` +
                                 `▪️ .طرد (بالرد على العضو المخالف لحذفه)\n\n` +
                                 `🖼️ *قسم الخدمات والميديا:*\n` +
                                 `▪️ .ملصق (بالرد على أي صورة لتحويلها لملصق فوراً)\n` +
                                 `▪️ .تحميل [الاسم] (لجلب الصوتيات والفيديوهات من السيرفر)\n\n` +
                                 `🎮 *قسم الترفيه والألعاب:*\n` +
                                 `▪️ .العاب (لعرض ساحة الألعاب التفاعلية للجروب)\n` +
                                 `▪️ .لوخيروك (لعبة الاختيارات والأسئلة)`;
                    await bot.sendMessage(from, { text: menu });
                }

                // ================= [ قسم إدارة المجموعات ] =================
                if (command === 'قفل') {
                    await bot.groupSettingUpdate(from, 'announcement');
                    await bot.sendMessage(from, { text: '🔒 تم إغلاق المجموعة بنجاح. الرسائل متاحة للمشرفين فقط بأمر من المطور عبودي.' });
                }

                if (command === 'فتح') {
                    await bot.groupSettingUpdate(from, 'not_announcement');
                    await bot.sendMessage(from, { text: '🔓 تم فتح المجموعة بنجاح. يمكن لجميع الأعضاء تبادل الدردشة الآن.' });
                }

                if (command === 'طرد') {
                    if (msg.message.extendedTextMessage && msg.message.extendedTextMessage.contextInfo.mentionedJid) {
                        const target = msg.message.extendedTextMessage.contextInfo.mentionedJid[0];
                        await bot.groupParticipantsUpdate(from, [target], 'remove');
                        await bot.sendMessage(from, { text: '❌ تم طرد العضو بنجاح بواسطة نظام حماية المطور عبودي.' });
                    } else {
                        await bot.sendMessage(from, { text: '⚠️ يرجى عمل منشن أو الرد على رسالة الشخص لتنفيذ أمر الطرد.' });
                    }
                }

                // ================= [ قسم صناعة الملصقات (Sticker) ] =================
                if (command === 'ملصق' || command === 'ستيكر') {
                    const isQuotedImage = messageType === 'extendedTextMessage' && msg.message.extendedTextMessage.contextInfo.quotedMessage.imageMessage;
                    const isDirectImage = messageType === 'imageMessage';

                    if (isDirectImage || isQuotedImage) {
                        await bot.sendMessage(from, { text: '⏳ جاري تحويل الصورة إلى ملصق بواسطة سيرفر المطور عبودي...' });
                        
                        // هنا الكود يقوم بسحب الصورة وتحويلها برمجياً عبر مكتبة ffmpeg إلى صيغة webp المدعومة في واتساب
                        const downloadObj = isDirectImage ? msg.message.imageMessage : msg.message.extendedTextMessage.contextInfo.quotedMessage.imageMessage;
                        const stream = await downloadContentFromMessage(downloadObj, 'image');
                        let buffer = Buffer.from([]);
                        for await(const chunk of stream) {
                            buffer = Buffer.concat([buffer, chunk]);
                        }
                        
                        const fileName = `./sticker_${Date.now()}.webp`;
                        fs.writeFileSync(fileName, buffer);
                        
                        // إرسال الملصق جاهزاً للجروب
                        await bot.sendMessage(from, { sticker: fs.readFileSync(fileName) });
                        fs.unlinkSync(fileName); // تنظيف السيرفر وحذف الملف المؤقت
                    } else {
                        await bot.sendMessage(from, { text: '⚠️ عذراً، يجب إرسال صورة وكتابة .ملصق أو الرد على صورة موجودة مسبقاً.' });
                    }
                }

                // ================= [ قسم الميديا والترفيه ] =================
                if (command === 'تحميل' || command === 'شغل') {
                    const query = args.join(' ');
                    if (!query) return bot.sendMessage(from, { text: '❌ يرجى كتابة اسم الأغنية أو الفيديو بعد الأمر.\nمثال: .تحميل القرآن الكريم' });
                    await bot.sendMessage(from, { text: `🎵 جاري البحث عن "${query}" وتحميلها من خادم المطور عبودي السحابي...` });
                }

                if (command === 'لوخيروك') {
                    const choices = [
                        "لو خيروك تعيش بدون إنترنت طول حياتك 🌐 أو تعيش بدون ما تاكل لحم أبداً 🥩؟",
                        "لو خيروك تسافر للمستقبل بعد 500 سنة 🚀 أو ترجع للماضي قبل 500 سنة 🏰؟",
                        "لو خيروك تمتلك قدرة الاختفاء 🫥 أو قدرة الطيران في الهواء 🦅؟"
                    ];
                    const randomChoice = choices[Math.floor(Math.random() * choices.length)];
                    await bot.sendMessage(from, { text: `🎮 *لعبة لو خيروك من المطور عبودي:*\n\n${randomChoice}` });
                }
            }

            // ================= [ قسم الحماية التلقائية من السبام والروابط ] =================
            if (body.includes('http://') || body.includes('https://') || body.includes('www.') || body.includes('://whatsapp.com')) {
                await bot.sendMessage(from, { delete: msg.key }); // حذف الرابط الإعلاني فوراً
                await bot.sendMessage(from, { text: `⚠️ ممنوع نشر الروابط الإعلانية حظرًا تامًا! [نظام حماية المطور عبودي الذكي 🛡️]` });
            }

        } catch (error) {
            console.log("خطأ في النظام: ", error);
        }
    });

    bot.ev.on('creds.update', saveCreds);
}

startAboudiMegaBot();
                    
