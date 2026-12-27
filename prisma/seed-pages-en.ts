// About ও পলিসি পেজের ইংরেজি লেখা — সাইট ইংরেজিতে দেখলে এগুলো দেখায় (অ্যাডমিন > পেজ থেকে এডিট করা যায়)
const CONTACT = `<p><b>Address:</b> House 83/89, Hazi Badsha Mia Road, Mintu Chattar, Matuail, Demra, Dhaka-1362<br/><b>Phone & WhatsApp:</b> 01586368113</p>`;

export const PAGES_EN: Record<string, { titleEn: string; contentEn: string }> = {
  about: {
    titleEn: "About Us",
    contentEn: `<p><b>Nitto Songsar</b> is a Bangladeshi online shop. As the name suggests ("everyday household"), our aim is to bring the things your home needs every day together in one place. Our goal is simple — to deliver <b>quality products at fair prices, without hassle</b>, right to your door.</p>
<p>Every order is carefully checked and packed at our own office and stock in Matuail, Dhaka. The biggest worry when shopping online is "Will the product match the picture?" — to remove that worry we offer <b>cash on delivery</b> across the country: receive the product, check it, then pay.</p>
<h2>Why choose us</h2>
<ul>
<li><b>Checked products:</b> every product is quality-checked before it is sent.</li>
<li><b>Cash on delivery:</b> no risk of paying in advance.</li>
<li><b>Fast delivery:</b> usually 1–2 days in Dhaka and 2–4 days outside Dhaka.</li>
<li><b>Easy returns:</b> if you receive a wrong or faulty product, we exchange it or refund you according to our return policy.</li>
<li><b>Direct contact:</b> our team is always available by phone or WhatsApp.</li>
</ul>
<h2>Our promise</h2>
<p>We believe a satisfied customer is our best advertisement. That is why we give every order the same care — from order confirmation to support after delivery.</p>`,
  },
  "privacy-policy": {
    titleEn: "Privacy Policy",
    contentEn: `<p>This privacy policy covers the <b>Nitto Songsar</b> website and Android app. It explains what information we collect when you use our website or app or place an order, why we collect it, and how we keep it safe. By using the website you agree to this policy.</p>
<h2>1. Information we collect</h2>
<ul>
<li><b>Order information:</b> name, mobile number, delivery address, district and any note you add.</li>
<li><b>Account information:</b> if you activate an account, your password (stored encrypted), points and gifts, and a profile photo if you add one.</li>
<li><b>Payment information:</b> if you pay online, the transaction number, amount and method. We never see or store card numbers or PINs.</li>
<li><b>Incomplete checkout information:</b> if you enter your number on the checkout form but do not finish the order, it may be kept so that we can help you.</li>
<li><b>Technical information:</b> IP address, browser and device type, pages visited — for security and to prevent fake orders.</li>
<li><b>Cookies and tracking:</b> we use tools such as Facebook Pixel, Google Analytics and TikTok Pixel, which collect visit and purchase statistics through cookies.</li>
</ul>
<h2>2. Why we use it</h2>
<ul>
<li>To process, confirm (by call/SMS) and deliver your order.</li>
<li>To provide customer support and handle returns/refunds.</li>
<li>To detect and prevent fake or fraudulent orders.</li>
<li>To improve the website and show you relevant offers/ads.</li>
</ul>
<h2>3. Who we share it with</h2>
<p>We <b>do not sell</b> your personal information. It is shared only when needed:</p>
<ul>
<li><b>Courier companies:</b> name, phone and address for delivery.</li>
<li><b>Payment gateway (SSLCommerz):</b> name, phone, address and amount when you pay online.</li>
<li><b>SMS service:</b> your mobile number, to send order updates or verification codes.</li>
<li><b>Advertising and analytics platforms</b> (such as Meta, Google, TikTok): information like phone numbers is sent only in encrypted (hashed) form.</li>
<li><b>Legal requirements:</b> when lawfully requested by government authorities.</li>
</ul>
<h2>4. How long we keep it</h2>
<p>Information is kept as long as it is needed for orders and accounts. </p>
<p>You can <a href="/account/delete">delete your account and information</a> yourself from your account. This removes your name, address, password, photo, points and gifts. For finished orders we keep the order number, products, amounts, district and mobile number, for our accounts and to prevent fake orders.</p>
<h2>5. Your rights</h2>
<p>Contact us to find out what information we hold about you, to correct it, or to stop marketing messages.</p>
<h2>6. Changes to this policy</h2>
<p>This policy may be updated when needed. Changes take effect as soon as they are published on this page.</p>
<h2>Contact</h2>${CONTACT}`,
  },
  "terms-and-conditions": {
    titleEn: "Terms & Conditions",
    contentEn: `<p>By using our website or placing an order, you accept the terms below.</p>
<h2>1. Orders and confirmation</h2>
<ul>
<li>After you order on the website, our representative will call you to confirm it. Orders are not shipped without confirmation.</li>
<li>We may cancel orders with wrong/incomplete information, repeated unanswered calls, or that look suspicious.</li>
<li>An order may be cancelled if the product runs out of stock or the price was listed wrongly; we will let you know if this happens.</li>
</ul>
<h2>2. Prices and payment</h2>
<ul>
<li>All prices are in Bangladeshi Taka (৳) and may change without notice. The price at the time of ordering applies.</li>
<li>Payment method: cash on delivery — pay the delivery person when you receive the product.</li>
</ul>
<h2>3. Delivery</h2>
<ul>
<li>Delivery charge: Dhaka City ৳70, near Dhaka (Savar, Gazipur, Narayanganj, Narsingdi) ৳100, outside Dhaka ৳120. This may change with offers.</li>
<li>Usual delivery time: 1–2 working days in Dhaka, 2–4 working days outside Dhaka. Natural disasters, strikes or courier issues may cause delays.</li>
<li>Check the product in front of the delivery person. Tell us right away if there is any problem.</li>
</ul>
<h2>4. Refusing an order</h2>
<p>If you refuse a confirmed order without a reasonable cause, cash on delivery may be disabled for you in future and you may be asked to pay the delivery charge.</p>
<h2>5. Product pictures and descriptions</h2>
<p>We try to show accurate pictures and descriptions. Colors may look slightly different depending on your device's screen.</p>
<h2>6. Intellectual property</h2>
<p>The text, pictures, logo and design of this website are our property; using them without permission is not allowed.</p>
<h2>7. Law</h2>
<p>These terms are governed by the laws of Bangladesh (including the Digital Commerce Operation Guidelines and the Consumer Rights Protection Act).</p>
<h2>Contact</h2>${CONTACT}`,
  },
  "customer-data-protection": {
    titleEn: "Customer Data Protection",
    contentEn: `<p>The security of your personal information is very important to us. These are the steps we take:</p>
<h2>1. Secure connection</h2>
<p>The whole website runs over SSL/HTTPS encryption, so nobody else can read the information you send over the internet.</p>
<h2>2. Limited access</h2>
<ul>
<li>Only authorised staff can see customer information, and each person sees only what their work requires.</li>
<li>The admin panel uses strong passwords, two-step verification (2FA) and limits on failed login attempts.</li>
</ul>
<h2>3. Safe storage</h2>
<ul>
<li>Data is kept on secure servers and backed up regularly.</li>
<li>Phone numbers and names are sent to advertising platforms (such as Meta) only in encrypted (SHA-256 hashed) form.</li>
<li>We do not collect any card or bank details, because payment is cash on delivery.</li>
</ul>
<h2>4. Third parties</h2>
<p>Our courier partners receive only the information needed for delivery (name, phone, address). We never sell or rent customer data to anyone.</p>
<h2>5. Your control</h2>
<p>To see, correct or delete your information, contact us at the address below. We respond within 7 working days.</p>
<h2>6. If something goes wrong</h2>
<p>If a data security incident ever happens, we will act quickly and inform the affected customers.</p>
<h2>Contact</h2>${CONTACT}`,
  },
  "return-refund-policy": {
    titleEn: "Return & Refund Policy",
    contentEn: `<p>Your satisfaction is our priority. Products can be returned or exchanged according to the rules below.</p>
<h2>1. Check at delivery</h2>
<p>Open and check the product in front of the delivery person. If the product is wrong, damaged or does not match the picture, you can return it by <b>paying only the delivery charge</b> — you do not pay for the product.</p>
<h2>2. Returns after delivery</h2>
<ul>
<li>Let us know by phone or WhatsApp <b>within 3 days</b> of receiving the product.</li>
<li>The product must be unused and intact, with its tags/packaging.</li>
<li>Sending a photo or video of the problem helps us solve it faster.</li>
</ul>
<h2>3. When returns apply</h2>
<ul>
<li>A wrong product, size or color was sent.</li>
<li>The product is damaged or faulty.</li>
<li>A part of the product is missing.</li>
</ul>
<h2>4. When returns do not apply</h2>
<ul>
<li>Products used, washed or damaged by the customer.</li>
<li>Change of mind only (the customer pays the delivery charge both ways; exchange is possible if in stock).</li>
<li>Hygiene products (such as undergarments, cosmetics) once the package is opened.</li>
</ul>
<h2>5. Refund process</h2>
<ul>
<li>After the returned product reaches us and is checked, the money is refunded <b>within 3–7 working days</b> via bKash/Nagad/bank.</li>
<li>If the return is due to our mistake, the full price and delivery charge are refunded.</li>
<li>Instead of a refund, you can choose another product of the same value.</li>
</ul>
<h2>Contact</h2>${CONTACT}`,
  },
};

type PageDb = { page: { updateMany(args: { where: object; data: object }): Promise<{ count: number }> } };

/** যে পেজে ইংরেজি লেখা নেই শুধু সেগুলোতে ইংরেজি বসায় (অ্যাডমিনের লেখা ইংরেজি বদলায় না) */
export async function fillEnglishPages(db: PageDb) {
  let n = 0;
  for (const [slug, p] of Object.entries(PAGES_EN)) {
    n += (await db.page.updateMany({ where: { slug, contentEn: null }, data: p })).count;
  }
  return n;
}
