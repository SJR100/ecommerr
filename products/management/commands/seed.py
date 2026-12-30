from django.core.management.base import BaseCommand
from categories.models import Category
from products.models import Brand, Product

DATA = [
    ("Linen Overshirt", "Clothing", "Northline", "59.00", 15),
    ("Everyday Sneaker", "Footwear", "Stride", "89.00", 0),
    ("Canvas Weekender", "Bags", "Northline", "120.00", 20),
    ("Wireless Headphones", "Electronics", "Auric", "149.00", 10),
]


class Command(BaseCommand):
    help = "Load sample products (safe to run twice)"

    def handle(self, *args, **options):
        for i, (name, cat, brand, price, off) in enumerate(DATA, 1):
            product, _ = Product.objects.get_or_create(name=name, defaults={
                "category": Category.objects.get_or_create(name=cat)[0],
                "brand": Brand.objects.get_or_create(name=brand)[0],
                "price": price, "discount_percent": off, "is_published": True,
                "description": f"Sample description for {name}.",
            })
            product.variants.get_or_create(sku=f"DEMO-{i}", defaults={"stock": 25})
        self.stdout.write(self.style.SUCCESS("Sample data loaded."))
