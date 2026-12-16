import React from 'react';
import { Txt } from '@/components/ui';
import { ingredientIcon } from '@/lib/ingredient-icon';

/**
 * The one ingredient icon used across the app (grocery List rows and Kitchen rows),
 * so both screens always show the same picture at the same size.
 */
export function IngredientIcon({ name, size = 20, dim = false, testID }: { name: string; size?: number; dim?: boolean; testID?: string }) {
  return (
    <Txt testID={testID} accessibilityElementsHidden importantForAccessibility="no" style={{ fontSize: size, lineHeight: Math.round(size * 1.25), opacity: dim ? 0.4 : 1 }}>
      {ingredientIcon(name)}
    </Txt>
  );
}
