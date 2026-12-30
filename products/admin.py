from django.contrib import admin
from categories.models import Category
from .models import Brand, Product, ProductImage, ProductVariant


class ImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1


class VariantInline(admin.TabularInline):
    model = ProductVariant
    extra = 1


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["name", "brand", "final_price", "is_published"]
    search_fields = ["name"]
    inlines = [ImageInline, VariantInline]


admin.site.register([Brand, Category])
