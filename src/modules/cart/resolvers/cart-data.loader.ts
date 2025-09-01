import { Injectable } from '@nestjs/common';
import DataLoader from 'dataloader';
import { Cart } from '../entities/cart.entity';
import { CartItem } from '../entities/cart-item.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';

@Injectable()
export class CartDataLoader {
  constructor(
    @InjectRepository(Cart)
    private readonly cartRepository: Repository<Cart>,
    @InjectRepository(CartItem)
    private readonly cartItemRepository: Repository<CartItem>,
  ) {}

  createCartLoader(): DataLoader<string, Cart | null> {
    return new DataLoader<string, Cart | null>(
      async (cartIds: readonly string[]) => {
        const carts = await this.cartRepository.find({
          where: { id: In(cartIds as string[]) },
          relations: ['items'],
        });

        const cartMap = new Map(carts.map((cart) => [cart.id, cart]));
        return cartIds.map((id: string) => cartMap.get(id) || null);
      },
    );
  }

  createCartItemsLoader(): DataLoader<string, CartItem[]> {
    return new DataLoader<string, CartItem[]>(
      async (cartIds: readonly string[]) => {
        const items = await this.cartItemRepository.find({
          where: { cartId: In(cartIds as string[]) },
          relations: ['product', 'productVariant'],
        });

        const itemsByCart = new Map<string, CartItem[]>();
        items.forEach((item) => {
          const cartItems = itemsByCart.get(item.cartId) || [];
          cartItems.push(item);
          itemsByCart.set(item.cartId, cartItems);
        });

        return cartIds.map((id: string) => itemsByCart.get(id) || []);
      },
    );
  }
}
