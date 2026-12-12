# Backend API Specification (`workshop01`)

เอกสารอ้างอิงสำหรับเชื่อมต่อ Frontend กับ Backend ของโปรเจกต์ `workshop01` (Node.js + Express + MongoDB) สรุปจากซอร์สโค้ดจริงในโปรเจกต์

---

## 1. ภาพรวมระบบและ Tech Stack

- **Runtime & Framework**: Node.js, Express (`~4.16.1`), Entry Point `./bin/www` -> `./app.js`
- **Database**: MongoDB + Mongoose (`^9.13.2`) เชื่อมต่อผ่าน `process.env.MONGO_URI` (ค่าใน `.env`: `mongodb://localhost:27017/store_db`)
- **Authentication**: JWT (`jsonwebtoken ^9.0.3`) + Password Hashing (`bcrypt ^6.0.0`, salt rounds `10`)
- **Middleware หลักใน `app.js`**:
  - `cors()` (เปิดรับทุก origin ด้วยค่า default)
  - `morgan('dev')`
  - `express.json()` และ `express.urlencoded({ extended: false })`
- **Port & Base URL**:
  - Port: `process.env.PORT || '3000'` (ค่าใน `.env`: `PORT=3000`)
  - Base URL: `http://localhost:3000/api/v1`

### Authentication Header

Endpoint ทั้งหมด **ยกเว้น** `POST /api/v1/register` และ `POST /api/v1/login` ต้องผ่าน `middleware/auth.js` โดยส่ง Header:

```http
Authorization: Bearer <jwt_token>
```

- JWT Payload: `{ "userId": "<user._id>" }` อายุ Token `1d`
- Middleware `auth` จะตรวจสอบ Token -> ดึง `User` จาก DB ด้วย `decoded.userId` -> ตรวจสอบ `user.isApproved === true` -> แนบ `req.user`

### รูปแบบ Response และ Error มาตรฐาน (`utils/response.js`)

ทุก Endpoint (ทั้งสำเร็จและ Error) ตอบกลับในโครงสร้างเดียวกัน:

```json
{
  "status": 200,
  "message": "success",
  "data": {}
}
```

- กรณี Error ค่า `data` จะเป็น `null` เสมอ และ `status` ใน JSON Body จะตรงกับ HTTP Status Code
- **หมายเหตุสำคัญ**:
  - Route ที่ไม่ตรงกับเส้นทางใดเลยใน `app.js` คืน HTTP **`400`** (`{ "status": 400, "message": "route not found", "data": null }`)
  - กรณีหา Resource ไม่พบ (`user not found`, `product not found`) ทุก Controller คืน HTTP **`400`** (ไม่ได้คืน `404`)
  - Unhandled error คืน HTTP **`500`** (`{ "status": 500, "message": "internal server error", "data": null }`)

#### Error มาตรฐานจาก Auth Middleware (HTTP `401` / `500`)

| HTTP Status | `message` | สาเหตุ |
| :--- | :--- | :--- |
| `401` | `"token is required"` | ไม่มี `Authorization` header หรือไม่ได้ขึ้นต้นด้วย `"Bearer "` |
| `401` | `"invalid or expired token"` | Token ไม่ถูกต้องหรือหมดอายุ (`JsonWebTokenError` / `TokenExpiredError`) |
| `401` | `"user not found"` | ไม่พบ User จาก `userId` ใน Token |
| `401` | `"account is waiting for approval"` | User มี `isApproved === false` |
| `500` | `"internal server error"` | ข้อผิดพลาดอื่นๆ ฝั่งเซิร์ฟเวอร์ |

---

## 2. Database Schema / Models (MongoDB)

ทุก Model เปิดใช้งาน `{ timestamps: true }` (มี `createdAt`, `updatedAt` และ `__v` อัตโนมัติ)

### 2.1 `User` (`models/User.js` | Collection: `users`)

| Field | Type | Constraints / Options | Default | หมายเหตุ |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary Key | auto | - |
| `username` | `String` | `required`, `unique: true`, `trim: true` | - | error: `'username is required'` |
| `password` | `String` | `required`, `minlength: 6` | - | error: `'password is required'` / `'password must be at least 6 characters'`, เก็บเป็น bcrypt hash |
| `isApproved` | `Boolean` | - | `false` | ต้องเป็น `true` จึงจะ login และใช้งาน API ที่ติด `auth` ได้ |
| `createdAt` | `Date` | auto (`timestamps: true`) | - | - |
| `updatedAt` | `Date` | auto (`timestamps: true`) | - | - |

### 2.2 `Product` (`models/Product.js` | Collection: `products`)

| Field | Type | Constraints / Options | Default | หมายเหตุ |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary Key | auto | - |
| `name` | `String` | `required`, `trim: true` | - | error: `'name is required'` |
| `price` | `Number` | `required`, `min: 0` | - | error: `'price is required'` / `'price must not be negative'` |
| `stock` | `Number` | `required`, `min: 0` | `0` | error: `'stock is required'` / `'stock must not be negative'` |
| `createdAt` | `Date` | auto (`timestamps: true`) | - | - |
| `updatedAt` | `Date` | auto (`timestamps: true`) | - | - |

### 2.3 `Order` (`models/Order.js` | Collection: `orders`)

| Field | Type | Constraints / Options | Default | Relation |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Primary Key | auto | - |
| `product` | `ObjectId` | `required` | - | `ref: 'Product'` |
| `user` | `ObjectId` | `required` | - | `ref: 'User'` |
| `quantity` | `Number` | `required`, `min: 1`, `Number.isInteger` | - | ต้องเป็นจำนวนเต็ม `>= 1` |
| `createdAt` | `Date` | auto (`timestamps: true`) | - | - |
| `updatedAt` | `Date` | auto (`timestamps: true`) | - | - |

---

## 3. รายการ API Endpoints

Base Path: `/api/v1`

### 3.1 Auth & Users (`routes/auth.js`)

#### 1) Register
- **Method & Path**: `POST /api/v1/register`
- **Auth**: ไม่ต้องใช้ (Public)
- **Params / Query**: ไม่มี
- **Request Body**:
```json
{
  "username": "alice",
  "password": "password123"
}
```
- **Response สำเร็จ (`201`)**:
```json
{
  "status": 201,
  "message": "register success",
  "data": {
    "_id": "6650a1b2c3d4e5f678901234",
    "username": "alice",
    "isApproved": false
  }
}
```
- **Response Error**:
  - `400`: `"username and password are required"` (เมื่อขาด `username` หรือ `password`)
  - `400`: `"password must be at least 6 characters"` (เมื่อ `password.length < 6`)
  - `400`: `"username already exists"` (เมื่อมี `username` นี้ในระบบแล้ว)
  - `500`: `"internal server error"`

#### 2) Login
- **Method & Path**: `POST /api/v1/login`
- **Auth**: ไม่ต้องใช้ (Public)
- **Params / Query**: ไม่มี
- **Request Body**:
```json
{
  "username": "alice",
  "password": "password123"
}
```
- **Response สำเร็จ (`200`)**:
```json
{
  "status": 200,
  "message": "login success",
  "data": {
    "token": "<jwt_token>",
    "user": {
      "_id": "6650a1b2c3d4e5f678901234",
      "username": "alice"
    }
  }
}
```
- **Response Error**:
  - `400`: `"username and password are required"`
  - `401`: `"invalid username or password"` (ไม่พบ User หรือรหัสผ่านไม่ตรง)
  - `401`: `"account is waiting for approval"` (`user.isApproved === false`)
  - `500`: `"internal server error"`

#### 3) Get All Users
- **Method & Path**: `GET /api/v1/users`
- **Auth**: Required (`Bearer <token>`)
- **Params / Query**: ไม่มี (เรียงตาม `createdAt` จากใหม่ไปเก่า และตัด `password` ออก)
- **Response สำเร็จ (`200`)**:
```json
{
  "status": 200,
  "message": "success",
  "data": [
    {
      "_id": "6650a1b2c3d4e5f678901234",
      "username": "alice",
      "isApproved": true,
      "createdAt": "2026-12-11T09:00:00.000Z",
      "updatedAt": "2026-12-11T09:05:00.000Z",
      "__v": 0
    }
  ]
}
```
- **Response Error**: `401` (Auth), `500` (`"internal server error"`)

#### 4) Approve User
- **Method & Path**: `PUT /api/v1/users/:id/approve`
- **Auth**: Required (`Bearer <token>`)
- **Path Params**: `id` (User `_id`)
- **Request Body**: ไม่มี
- **Response สำเร็จ (`200`)**:
```json
{
  "status": 200,
  "message": "approve success",
  "data": {
    "_id": "6650a1b2c3d4e5f678901234",
    "username": "alice",
    "isApproved": true
  }
}
```
- **Response Error**:
  - `400`: `"invalid user id"`
  - `400`: `"user not found"`
  - `400`: `"user is already approved"`
  - `401`: (Auth)
  - `500`: `"internal server error"`

#### 5) Update User
- **Method & Path**: `PUT /api/v1/users/:id`
- **Auth**: Required (`Bearer <token>`)
- **Path Params**: `id` (User `_id`)
- **Request Body** (อัปเดตได้เฉพาะ `username`):
```json
{
  "username": "alice_updated"
}
```
- **Response สำเร็จ (`200`)**:
```json
{
  "status": 200,
  "message": "update user success",
  "data": {
    "_id": "6650a1b2c3d4e5f678901234",
    "username": "alice_updated",
    "isApproved": true,
    "createdAt": "2026-12-11T09:00:00.000Z",
    "updatedAt": "2026-12-11T09:10:00.000Z",
    "__v": 0
  }
}
```
- **Response Error**:
  - `400`: `"invalid user id"`
  - `400`: `"username is required"` (เมื่อไม่มี `username` หรือ trim แล้วว่าง)
  - `400`: `"user not found"`
  - `400`: `"username already exists"` (`MongoServerError` code `11000`)
  - `400`: Mongoose `ValidationError` / `CastError` message
  - `401`: (Auth)
  - `500`: `"internal server error"`

#### 6) Delete User
- **Method & Path**: `DELETE /api/v1/users/:id`
- **Auth**: Required (`Bearer <token>`)
- **Path Params**: `id` (User `_id`)
- **Response สำเร็จ (`200`)**:
```json
{
  "status": 200,
  "message": "delete user success",
  "data": {
    "_id": "6650a1b2c3d4e5f678901234",
    "username": "alice_updated",
    "isApproved": true,
    "createdAt": "2026-12-11T09:00:00.000Z",
    "updatedAt": "2026-12-11T09:10:00.000Z",
    "__v": 0
  }
}
```
- **Response Error**:
  - `400`: `"invalid user id"`
  - `400`: `"cannot delete yourself"` (เมื่อ `id` ตรงกับ `req.user._id`)
  - `400`: `"user not found"`
  - `401`: (Auth)
  - `500`: `"internal server error"`

---

### 3.2 Products (`routes/products.js`)

> Route ทั้งหมดภายใต้ `/api/v1/products` **ต้องส่ง JWT (`auth`) ทุกเส้นทาง**

#### 7) Get All Products
- **Method & Path**: `GET /api/v1/products`
- **Auth**: Required (`Bearer <token>`)
- **Params / Query**: ไม่มี
- **Response สำเร็จ (`200`)**:
```json
{
  "status": 200,
  "message": "success",
  "data": [
    {
      "_id": "6650b1b2c3d4e5f678905678",
      "name": "Mechanical Keyboard",
      "price": 2500,
      "stock": 10,
      "createdAt": "2026-12-11T09:00:00.000Z",
      "updatedAt": "2026-12-11T09:00:00.000Z",
      "__v": 0
    }
  ]
}
```
- **Response Error**: `401` (Auth), `500` (`"internal server error"`)

#### 8) Get Product By ID
- **Method & Path**: `GET /api/v1/products/:id`
- **Auth**: Required (`Bearer <token>`)
- **Path Params**: `id` (Product `_id`)
- **Response สำเร็จ (`200`)**:
```json
{
  "status": 200,
  "message": "success",
  "data": {
    "_id": "6650b1b2c3d4e5f678905678",
    "name": "Mechanical Keyboard",
    "price": 2500,
    "stock": 10,
    "createdAt": "2026-12-11T09:00:00.000Z",
    "updatedAt": "2026-12-11T09:00:00.000Z",
    "__v": 0
  }
}
```
- **Response Error**:
  - `400`: `"invalid product id"`
  - `400`: `"product not found"`
  - `401`: (Auth)
  - `500`: `"internal server error"`

#### 9) Create Product
- **Method & Path**: `POST /api/v1/products`
- **Auth**: Required (`Bearer <token>`)
- **Request Body** (`stock` ไม่ส่งได้ จะได้ค่า default `0`):
```json
{
  "name": "Mechanical Keyboard",
  "price": 2500,
  "stock": 10
}
```
- **Response สำเร็จ (`201`)**:
```json
{
  "status": 201,
  "message": "create product success",
  "data": {
    "_id": "6650b1b2c3d4e5f678905678",
    "name": "Mechanical Keyboard",
    "price": 2500,
    "stock": 10,
    "createdAt": "2026-12-11T09:00:00.000Z",
    "updatedAt": "2026-12-11T09:00:00.000Z",
    "__v": 0
  }
}
```
- **Response Error**:
  - `400`: Mongoose `ValidationError` / `CastError` message (เช่น ขาด `name`/`price` หรือค่า `price`/`stock` น้อยกว่า `0`)
  - `401`: (Auth)
  - `500`: `"internal server error"`

#### 10) Update Product
- **Method & Path**: `PUT /api/v1/products/:id`
- **Auth**: Required (`Bearer <token>`)
- **Path Params**: `id` (Product `_id`)
- **Request Body** (ส่งเฉพาะ field ที่ต้องการแก้ได้อย่างน้อย 1 field จาก `name`, `price`, `stock`):
```json
{
  "price": 2300,
  "stock": 15
}
```
- **Response สำเร็จ (`200`)**:
```json
{
  "status": 200,
  "message": "update product success",
  "data": {
    "_id": "6650b1b2c3d4e5f678905678",
    "name": "Mechanical Keyboard",
    "price": 2300,
    "stock": 15,
    "createdAt": "2026-12-11T09:00:00.000Z",
    "updatedAt": "2026-12-11T09:15:00.000Z",
    "__v": 0
  }
}
```
- **Response Error**:
  - `400`: `"invalid product id"`
  - `400`: `"no data to update"` (เมื่อไม่ส่ง `name`, `price`, `stock` เลย)
  - `400`: `"product not found"`
  - `400`: Mongoose `ValidationError` / `CastError` message
  - `401`: (Auth)
  - `500`: `"internal server error"`

#### 11) Delete Product
- **Method & Path**: `DELETE /api/v1/products/:id`
- **Auth**: Required (`Bearer <token>`)
- **Path Params**: `id` (Product `_id`)
- **Response สำเร็จ (`200`)**:
```json
{
  "status": 200,
  "message": "delete product success",
  "data": {
    "_id": "6650b1b2c3d4e5f678905678",
    "name": "Mechanical Keyboard",
    "price": 2300,
    "stock": 15,
    "createdAt": "2026-12-11T09:00:00.000Z",
    "updatedAt": "2026-12-11T09:15:00.000Z",
    "__v": 0
  }
}
```
- **Response Error**:
  - `400`: `"invalid product id"`
  - `400`: `"product not found"`
  - `401`: (Auth)
  - `500`: `"internal server error"`

---

### 3.3 Cart

**ไม่มี Endpoints สำหรับ Cart ในระบบนี้** (ดูรายละเอียดเพิ่มเติมในหัวข้อที่ 5)

---

### 3.4 Orders (`routes/orders.js`)

#### 12) Get All Orders
- **Method & Path**: `GET /api/v1/orders`
- **Auth**: Required (`Bearer <token>`)
- **Params / Query**: ไม่มี
- **พฤติกรรม**: ดึง Order **ทั้งหมดในระบบ** (ไม่ได้กรองเฉพาะ User ที่ login), เรียง `createdAt` จากใหม่ไปเก่า, `populate('product', 'name price')` และ `populate('user', 'username')`
- **Response สำเร็จ (`200`)**:
```json
{
  "status": 200,
  "message": "success",
  "data": [
    {
      "_id": "6650c1b2c3d4e5f678909999",
      "product": {
        "_id": "6650b1b2c3d4e5f678905678",
        "name": "Mechanical Keyboard",
        "price": 2300
      },
      "user": {
        "_id": "6650a1b2c3d4e5f678901234",
        "username": "alice"
      },
      "quantity": 2,
      "createdAt": "2026-12-11T09:20:00.000Z",
      "updatedAt": "2026-12-11T09:20:00.000Z",
      "__v": 0
    }
  ]
}
```
> หมายเหตุ: หาก `Product` หรือ `User` ที่ถูกอ้างอิงถูกลบออกจาก DB แล้ว ค่า `product` หรือ `user` ใน response จะเป็น `null`
- **Response Error**: `401` (Auth), `500` (`"internal server error"`)

#### 13) Get Orders By Product ID
- **Method & Path**: `GET /api/v1/products/:id/orders`
- **Auth**: Required (`Bearer <token>`)
- **Path Params**: `id` (Product `_id`)
- **พฤติกรรม**: เรียง `createdAt` จากใหม่ไปเก่า, `populate('user', 'username')` (ฟิลด์ `product` ยังคงเป็น string `_id` ไม่ได้ populate)
- **Response สำเร็จ (`200`)**:
```json
{
  "status": 200,
  "message": "success",
  "data": [
    {
      "_id": "6650c1b2c3d4e5f678909999",
      "product": "6650b1b2c3d4e5f678905678",
      "user": {
        "_id": "6650a1b2c3d4e5f678901234",
        "username": "alice"
      },
      "quantity": 2,
      "createdAt": "2026-12-11T09:20:00.000Z",
      "updatedAt": "2026-12-11T09:20:00.000Z",
      "__v": 0
    }
  ]
}
```
- **Response Error**:
  - `400`: `"invalid product id"`
  - `400`: `"product not found"`
  - `401`: (Auth)
  - `500`: `"internal server error"`

#### 14) Create Order (สั่งซื้อสินค้ารายการเดียว)
- **Method & Path**: `POST /api/v1/products/:id/orders`
- **Auth**: Required (`Bearer <token>`)
- **Path Params**: `id` (Product `_id`)
- **Request Body** (`quantity` ต้องเป็น JSON number ชนิด integer และ `>= 1`):
```json
{
  "quantity": 2
}
```
- **Response สำเร็จ (`201`)**:
```json
{
  "status": 201,
  "message": "create order success",
  "data": {
    "_id": "6650c1b2c3d4e5f678909999",
    "product": "6650b1b2c3d4e5f678905678",
    "user": "6650a1b2c3d4e5f678901234",
    "quantity": 2,
    "createdAt": "2026-12-11T09:20:00.000Z",
    "updatedAt": "2026-12-11T09:20:00.000Z",
    "__v": 0
  }
}
```
- **Response Error**:
  - `400`: `"invalid product id"`
  - `400`: `"quantity must be an integer of at least 1"` (เช่น ส่ง string `"2"`, ทศนิยม `1.5`, หรือ `< 1`)
  - `400`: `"product not found"`
  - `400`: `"not enough stock"`
  - `401`: (Auth)
  - `500`: `"internal server error"`

---

## 4. Business Logic / Flow สำคัญ

1. **User Registration & Approval Flow**:
   - สมัครสมาชิก (`POST /register`) จะได้ `isApproved: false` เสมอ และยัง Login ไม่ได้
   - ต้องมี User ที่ `isApproved: true` อยู่แล้วเรียก `PUT /api/v1/users/:id/approve` จึงจะเปิดใช้งาน User ใหม่ได้
   - ไม่มีระบบ Role (Admin/Customer) — User ที่ `isApproved: true` ทุกคนเข้าถึงได้ทุก Endpoint เหมือนกันทั้งหมด (จัดการ User, CRUD สินค้า, ดู Order ทั้งหมด)
   - ทุก Request ที่ผ่าน `auth` middleware จะเช็ค `isApproved` จาก DB ซ้ำทุกครั้ง (หากโดนลบหรือ `isApproved` เป็น `false` Token เดิมจะถูกปฏิเสธด้วย `401`)

2. **การตัดสต็อกแบบ Atomic และ Rollback (`orderController.js`)**:
   - เมื่อเรียก `POST /api/v1/products/:id/orders`:
     1. ตรวจ `mongoose.isValidObjectId(id)` และ `Number.isInteger(quantity) && quantity >= 1`
     2. ใช้ `Product.findOneAndUpdate({ _id: id, stock: { $gte: quantity } }, { $inc: { stock: -quantity } }, { new: true })` เพื่อเช็คและหักสต็อกในคำสั่งเดียว ป้องกัน Race Condition
     3. หากไม่พบผลลัพธ์ จะเช็ค `Product.exists({ _id: id })` เพื่อแยก error ระหว่าง `"product not found"` กับ `"not enough stock"`
     4. สร้างเอกสารใน `Order` ด้วย `user: req.user._id`; หาก `Order.create` ล้มเหลว จะคืนสต็อกกลับด้วย `$inc: { stock: quantity }`

3. **การคำนวณราคา / ยอดรวม**:
   - Backend **ไม่ได้คำนวณและไม่ได้เก็บ `unitPrice` หรือ `totalPrice` ใน `Order`**
   - ฝั่ง Frontend ต้องคำนวณยอดรวมเองจาก `order.product.price * order.quantity` (ใช้ข้อมูลจาก `GET /api/v1/orders` ซึ่ง `populate('product', 'name price')` ให้)
   - เนื่องจากไม่มีการ Snapshot ราคาไว้ใน `Order` หากราคาสินค้าถูกแก้ไขในภายหลัง ยอดที่คำนวณได้จะเปลี่ยนตามราคาปัจจุบันของ Product

4. **สถานะ Order**:
   - **ไม่มีระบบ Order Status** ใน Schema และไม่มี Endpoint แก้ไข/ยกเลิก Order หลังจากสร้างแล้ว

---

## 5. Missing / Notes for Frontend

รายการช่องว่างและข้อจำกัดของ Backend เมื่อเทียบกับฟีเจอร์ฝั่ง Frontend (หน้าแสดงสินค้า/รายละเอียด, ตะกร้าสินค้าเพิ่ม-ลบได้, หน้าจัดการสินค้าและ Order):

### A. Auth & User Management
- **สินค้าเป็น Private ทั้งหมด**: `GET /api/v1/products` และ `GET /api/v1/products/:id` ติด `auth` middleware ทำให้หน้าแสดงสินค้าสำหรับผู้ใช้ที่ยังไม่ Login ไม่สามารถดึงข้อมูลสินค้าได้ (Frontend ต้องบังคับ Login ก่อน หรือแก้ไข Backend เอา `auth` ออกจาก `GET` สินค้า)
- **ไม่มี User Role (`admin` / `user`)**: ฝั่ง Frontend ไม่สามารถแยกสิทธิ์เมนู Admin (หน้าจัดการสินค้า/User/Order ทั้งหมด) จาก Backend Token/User object ได้ เพราะไม่มีฟิลด์ `role`
- **ไม่มี Endpoint `/me` สำหรับดึงข้อมูลผู้ใช้ปัจจุบัน**: มีเฉพาะข้อมูล `{ _id, username }` ที่ได้ตอน `POST /api/v1/login`
- **Bootstrap ปัญหาผู้ใช้คนแรก**: ไม่มีระบบ Seed Admin และ `PUT /users/:id/approve` ต้องใช้ Token ของคนที่ Approved แล้ว การเริ่มระบบครั้งแรกต้องไปแก้ `isApproved: true` ใน MongoDB โดยตรง

### B. หน้าแสดงสินค้า / รายละเอียดสินค้า
- **ข้อมูลสินค้ามีจำกัด**: `Product` มีแค่ `name`, `price`, `stock` — **ไม่มี** `description`, `image` / `images`, `category` (Frontend ต้องใช้ placeholder image หรือ mock metadata เสริมเอง)
- **ไม่มี Search / Filter / Sort / Pagination**: `GET /api/v1/products` คืน Array ของสินค้าทั้งหมดในครั้งเดียว Frontend ต้องทำ Search, Filter และ Pagination ฝั่ง Client

### C. ตะกร้าสินค้า (Cart) และการสั่งซื้อ (Checkout)
- **ไม่มี Cart API ใน Backend**: ไม่มี Model หรือ Endpoint สำหรับเพิ่ม/ลด/ลบ/ดึงรายการในตะกร้า — Frontend ต้องเก็บ Cart state เองทั้งหมด (เช่น State Management / `localStorage`)
- **ไม่มี Multi-item Order / Checkout**: `POST /api/v1/products/:id/orders` รับได้เพียง 1 สินค้าต่อ 1 Request เท่านั้น
  - หากกด Checkout ตะกร้าที่มีหลายสินค้า Frontend ต้องวนยิง `POST /api/v1/products/:id/orders` ทีละรายการ
  - **ข้อควรระวัง**: การยิงแยกทีละรายการไม่มี Transaction ครอบทั้งตะกร้า ถ้ารายการที่ 2 สต็อกไม่พอ รายการที่ 1 จะถูกหักสต็อกและสร้าง Order ไปแล้ว (และไม่มี API ยกเลิก Order)
- **ชนิดข้อมูล `quantity`**: ต้องส่งเป็น JSON `number` ที่เป็นจำนวนเต็มเท่านั้น (`Number.isInteger`) ห้ามส่งเป็น `string`

### D. หน้าจัดการสินค้าและ Order
- **ไม่มี `GET /api/v1/orders/:id`**: ดูรายละเอียด Order เดี่ยวไม่ได้ ต้องใช้ข้อมูลจาก `GET /api/v1/orders`
- **ไม่มี Order ของฉัน (`my-orders`)**: `GET /api/v1/orders` คืน Order ของทุกคนในระบบ ถ้า Frontend ต้องการหน้าประวัติคำสั่งซื้อของผู้ใช้ปัจจุบัน ต้อง filter ฝั่ง Client ด้วย `order.user?._id === currentUser._id`
- **ไม่มี Order Status & Cancel/Delete Order**: ไม่มีสถานะ Order (`pending`, `paid`, `cancelled` ฯลฯ), ไม่มีข้อมูลที่อยู่จัดส่ง/การชำระเงิน, และไม่มี Endpoint ยกเลิกหรือลบ Order พร้อมคืนสต็อก
- **ต้อง Handle Reference เป็น `null`**: เมื่อ Product หรือ User ถูกลบ `GET /api/v1/orders` จะคืน `product: null` หรือ `user: null` ในรายการ Order เก่า (Frontend ต้องเขียน null-safe เช่น `order.product?.name ?? 'สินค้าถูกลบ'`)
- **Error HTTP Status เป็น `400` ทั้งหมด**: รวมถึงกรณี Not Found (`product not found`, `user not found`, `route not found`) — Axios/Fetch wrapper ฝั่ง Frontend ควรอ่าน `message` จาก response body แทนการพึ่งพา status `404`
