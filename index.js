import express from 'express'
import fs from 'fs/promises'

const app = express()
const PORT = 3000
const FILE = 'products.json'

app.use(express.json())

async function readProducts() {
    const data = await fs.readFile(FILE, 'utf-8')
    return JSON.parse(data)
}

async function writeProducts(products) {
    await fs.writeFile(FILE, JSON.stringify(products, null, 2))
}

// დამატებითი: ვალიდაცია
function validate(body, partial = false) {
    const errors = []
    const { name, price, category, stock } = body

    if (!partial || name !== undefined) {
        if (typeof name !== 'string' || name.trim().length < 2) errors.push('name must be at least 2 characters')
    }
    if (!partial || price !== undefined) {
        if (typeof price !== 'number' || price <= 0) errors.push('price must be a positive number')
    }
    if (category !== undefined && typeof category !== 'string') errors.push('category must be a string')
    if (stock !== undefined && (!Number.isInteger(stock) || stock < 0)) errors.push('stock must be a non-negative integer')

    return errors
}

// GET /products
// დამატებითი: ?search=  ?category=  ?minPrice=  ?maxPrice=  ?sort=price|-price|name  ?page=  ?limit=
app.get('/products', async (req, res) => {
    let products = await readProducts()
    const { search, category, minPrice, maxPrice, sort, page = 1, limit = 10 } = req.query

    if (search) products = products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()))
    if (category) products = products.filter((p) => p.category?.toLowerCase() === category.toLowerCase())
    if (minPrice) products = products.filter((p) => p.price >= Number(minPrice))
    if (maxPrice) products = products.filter((p) => p.price <= Number(maxPrice))

    if (sort) {
        const desc = sort.startsWith('-')
        const key = desc ? sort.slice(1) : sort
        products.sort((a, b) => {
            if (a[key] > b[key]) return desc ? -1 : 1
            if (a[key] < b[key]) return desc ? 1 : -1
            return 0
        })
    }

    const total = products.length
    const start = (Number(page) - 1) * Number(limit)
    products = products.slice(start, start + Number(limit))

    res.json({ total, page: Number(page), limit: Number(limit), data: products })
})

// GET /products/:id
app.get('/products/:id', async (req, res) => {
    const products = await readProducts()
    const product = products.find((p) => p.id === Number(req.params.id))
    if (!product) return res.status(404).json({ message: 'product not found' })
    res.json(product)
})

// POST /products
app.post('/products', async (req, res) => {
    const errors = validate(req.body)
    if (errors.length) return res.status(400).json({ errors })

    const products = await readProducts()
    const lastId = products.length ? products[products.length - 1].id : 0
    const newProduct = {
        id: lastId + 1,
        name: req.body.name.trim(),
        price: req.body.price,
        category: req.body.category || 'other',
        stock: req.body.stock ?? 0,
        createdAt: new Date().toISOString(),
    }
    products.push(newProduct)
    await writeProducts(products)
    res.status(201).json(newProduct)
})

// PUT /products/:id
app.put('/products/:id', async (req, res) => {
    const products = await readProducts()
    const index = products.findIndex((p) => p.id === Number(req.params.id))
    if (index === -1) return res.status(404).json({ message: 'product not found' })

    const errors = validate(req.body, true)
    if (errors.length) return res.status(400).json({ errors })

    const { name, price, category, stock } = req.body
    products[index] = {
        ...products[index],
        ...(name !== undefined && { name: name.trim() }),
        ...(price !== undefined && { price }),
        ...(category !== undefined && { category }),
        ...(stock !== undefined && { stock }),
        updatedAt: new Date().toISOString(),
    }
    await writeProducts(products)
    res.json(products[index])
})

// DELETE /products/:id
app.delete('/products/:id', async (req, res) => {
    const products = await readProducts()
    const index = products.findIndex((p) => p.id === Number(req.params.id))
    if (index === -1) return res.status(404).json({ message: 'product not found' })

    const [deleted] = products.splice(index, 1)
    await writeProducts(products)
    res.json({ message: 'product deleted', product: deleted })
})

// 404 სხვა როუტებისთვის
app.use((req, res) => {
    res.status(404).json({ message: 'route not found' })
})

app.listen(PORT, () => {
    console.log(`server running on http://localhost:${PORT}`)
})
