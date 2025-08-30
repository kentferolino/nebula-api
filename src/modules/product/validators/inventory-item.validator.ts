import {
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';

@ValidatorConstraint({ name: 'InventoryItemValidator', async: false })
export class InventoryItemValidator implements ValidatorConstraintInterface {
  validate(_value: any, args: ValidationArguments): boolean {
    const obj = args.object as Record<string, any>;
    const hasProductId =
      obj['productId'] !== undefined && obj['productId'] !== null;
    const hasVariantId =
      obj['variantId'] !== undefined && obj['variantId'] !== null;

    // Exactly one should be defined (XOR)
    return (hasProductId && !hasVariantId) || (!hasProductId && hasVariantId);
  }

  defaultMessage(args: ValidationArguments): string {
    const obj = args.object as Record<string, any>;
    const hasProductId =
      obj['productId'] !== undefined && obj['productId'] !== null;
    const hasVariantId =
      obj['variantId'] !== undefined && obj['variantId'] !== null;

    if (hasProductId && hasVariantId) {
      return 'Both productId and variantId cannot be provided at the same time';
    }
    if (!hasProductId && !hasVariantId) {
      return 'Either productId or variantId must be provided';
    }
    return 'Invalid inventory item configuration';
  }
}
